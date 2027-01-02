package api

import (
	"context"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
)

// ArtStation for artists, like GitHub for developers. It has no open API, but every portfolio has a
// public RSS feed with the newest 50 artworks, their dates and the artist's headline.

var (
	artBase   = "https://www.artstation.com"
	artUserRe = regexp.MustCompile(`^[a-z0-9_-]{2,60}$`)
	artImage  = regexp.MustCompile(`<img[^>]+src="(https://cdn[a-z]?\.artstation\.com/[^"]+)"`)
)

const artFeedSize = 50 // a feed never has more

type artwork struct {
	Title string `bson:"title" json:"title"`
	URL   string `bson:"url" json:"url"`
	Image string `bson:"image" json:"image"`
	Day   string `bson:"day" json:"day"`
}

type artstation struct {
	Username string      `bson:"username"`
	Days     []activeDay `bson:"days"`
	Total    int         `bson:"total"`
	Works    []artwork   `bson:"works"` // the newest few
	Proven   bool        `bson:"proven,omitempty"`
	SyncedAt *time.Time  `bson:"syncedAt"`
	TriedAt  *time.Time  `bson:"triedAt"`
}

type artInfo struct {
	Username string    `json:"username"`
	Total    int       `json:"total"`
	More     bool      `json:"more"` // the feed was full, so there may be more
	Days     int       `json:"days"`
	Works    []artwork `json:"works"`
	Proven   bool      `json:"proven"`
	SyncedAt *string   `json:"syncedAt"`
}

func (a *artstation) info() *artInfo {
	if a == nil {
		return nil
	}
	return &artInfo{a.Username, a.Total, a.Total >= artFeedSize, len(a.Days), filled(a.Works), a.Proven, iso(a.SyncedAt)}
}

var errNoArtist = errors.New("no such artist")

// fetchArtStation reads someone's feed, and the headline on their profile.
func fetchArtStation(ctx context.Context, username string) (*artstation, string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, artBase+"/"+url.PathEscape(username)+".rss", nil)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("User-Agent", "Stackfolk-Builder-Network/1.0")
	resp, err := ghHTTP.Do(req)
	if err != nil {
		return nil, "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, "", errNoArtist
	}
	if resp.StatusCode != http.StatusOK {
		return nil, "", fmt.Errorf("artstation status %d", resp.StatusCode)
	}
	return readArtFeed(io.LimitReader(resp.Body, 3<<20), username)
}

func readArtFeed(in io.Reader, username string) (*artstation, string, error) {
	var feed struct {
		Channel struct {
			Title       string `xml:"title"`
			Description string `xml:"description"`
			Items       []struct {
				Title   string `xml:"title"`
				Link    string `xml:"link"`
				Date    string `xml:"pubDate"`
				Content string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
			} `xml:"item"`
		} `xml:"channel"`
	}
	if err := xml.NewDecoder(in).Decode(&feed); err != nil {
		return nil, "", err
	}
	artist := strings.TrimSuffix(trim(feed.Channel.Title), " on ArtStation")
	now := time.Now()
	a := &artstation{Username: username, Days: []activeDay{}, Works: []artwork{}, SyncedAt: &now, TriedAt: &now}
	for _, item := range feed.Channel.Items {
		at, err := time.Parse(time.RFC1123Z, trim(item.Date))
		if err != nil {
			continue
		}
		a.Total++
		day := at.In(ist).Format(dayShape)
		a.Days = mergeDays(a.Days, []activeDay{{day, 1}})
		link := trim(item.Link)
		if image := artImage.FindStringSubmatch(item.Content); image != nil && len(a.Works) < 3 && strings.HasPrefix(link, "https://www.artstation.com/") {
			a.Works = append(a.Works, artwork{cut(strings.TrimSuffix(trim(item.Title), " by "+artist), 120), link, image[1], day})
		}
	}
	return a, feed.Channel.Description, nil
}

// readArtUser takes a username or the address of a portfolio.
func readArtUser(v string) string {
	v = strings.ToLower(strings.TrimPrefix(trim(v), "@"))
	if strings.Contains(v, "artstation.com") {
		u, err := url.Parse(readSafeHTTPS(v))
		if err != nil {
			return ""
		}
		if sub := strings.TrimSuffix(u.Hostname(), ".artstation.com"); sub != "www" && sub != u.Hostname() {
			return sub
		}
		v, _, _ = strings.Cut(strings.Trim(u.Path, "/"), "/")
	}
	return v
}

func artTrouble(err error, username string) error {
	if errors.Is(err, errNoArtist) {
		return failField(404, "There is no ArtStation profile called "+username+".", "username")
	}
	return failField(502, "ArtStation did not answer. Please try again in a few minutes.", "username")
}

func (s *Server) connectArtStation(r *request, m *member) error {
	ctx := r.Context()
	username := readArtUser(str(r.body["username"]))
	if username == "" {
		if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$unset": bson.M{"art": ""}}); err != nil {
			return err
		}
		m.Art = nil
		if err := s.dropTick(ctx, m, "pink"); err != nil {
			return err
		}
		return r.json(200, object{"user": m.own(), "artstation": nil})
	}
	if !artUserRe.MatchString(username) {
		return failField(400, "Enter a valid ArtStation username.", "username")
	}
	if _, err := s.rateLimit(ctx, "artsync:"+m.ID, 12, 60, "ArtStation was synced recently. Try again in a bit."); err != nil {
		return err
	}
	art, _, err := fetchArtStation(ctx, username)
	if err != nil {
		return artTrouble(err, username)
	}
	same := m.Art != nil && m.Art.Username == username
	art.Proven = same && m.Art.Proven
	if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"art": art}}); err != nil {
		return err
	}
	m.Art = art
	if !same {
		if err := s.dropTick(ctx, m, "pink"); err != nil {
			return err
		}
	}
	s.cardCache.del(m.Handle)
	return r.json(200, object{"user": m.own(), "artstation": art.info()})
}

func (s *Server) syncArtStation(r *request, m *member) error {
	if m.Art == nil {
		return fail(400, "Connect an ArtStation account first.")
	}
	r.body = input{"username": m.Art.Username}
	return s.connectArtStation(r, m)
}

// freshArt updates artworks that are more than an hour old. If ArtStation does not answer, the old ones stay.
func (s *Server) freshArt(ctx context.Context, m *member) {
	if m.Art == nil || (m.Art.TriedAt != nil && time.Since(*m.Art.TriedAt) < time.Hour) {
		return
	}
	art, _, err := fetchArtStation(ctx, m.Art.Username)
	set := bson.M{"art.triedAt": time.Now()}
	if err == nil {
		set = bson.M{"art.days": art.Days, "art.total": art.Total, "art.works": art.Works, "art.syncedAt": art.SyncedAt, "art.triedAt": art.TriedAt}
	}
	// Only if they did not connect another account in the meantime
	done, uerr := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID, "art.username": m.Art.Username}, bson.M{"$set": set})
	if err == nil && uerr == nil && done.MatchedCount > 0 {
		art.Proven = m.Art.Proven
		m.Art = art
	}
}
