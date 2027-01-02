package api

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

const artFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
<title>Mira on ArtStation</title><description>Artist. stackfolk.org/u/mira</description>
<item><title>Castle by Mira</title><content:encoded><![CDATA[<a href="x"><img src="https://cdna.artstation.com/p/a.jpg?1" alt=""/></a>]]></content:encoded>
<pubDate>Tue, 15 Dec 2026 14:45:53 -0600</pubDate><link>https://www.artstation.com/artwork/2LWRPa</link></item>
<item><title>Bad link by Mira</title><content:encoded><![CDATA[<img src="https://cdna.artstation.com/p/b.jpg"/>]]></content:encoded>
<pubDate>Tue, 15 Dec 2026 10:00:00 +0530</pubDate><link>javascript:alert(1)</link></item>
<item><title>No date</title><pubDate>soon</pubDate><link>https://www.artstation.com/artwork/x</link></item>
</channel></rss>`

func TestArtFeed(t *testing.T) {
	a, headline, err := readArtFeed(strings.NewReader(artFeed), "mira")
	if err != nil {
		t.Fatal(err)
	}
	// 14:45 in Chicago is already the next day in India
	if a.Total != 2 || len(a.Days) != 2 || a.Days[0].Day != "2026-12-15" || a.Days[1].Day != "2026-12-16" {
		t.Fatalf("days = %+v, total %d", a.Days, a.Total)
	}
	if len(a.Works) != 1 || a.Works[0] != (artwork{"Castle", "https://www.artstation.com/artwork/2LWRPa", "https://cdna.artstation.com/p/a.jpg?1", "2026-12-16"}) {
		t.Fatalf("works = %+v", a.Works)
	}
	if !proofIn(headline, "mira") || proofIn(headline, "mir") || proofIn("stackfolk.org/u/mira_2", "mira") {
		t.Fatal("the proof must be for exactly this username")
	}
	if _, _, err := readArtFeed(strings.NewReader("<html>Just a moment"), "mira"); err == nil {
		t.Fatal("a page that is not a feed must be an error")
	}
}

func TestReadArtUser(t *testing.T) {
	for in, want := range map[string]string{"wlop": "wlop", " @WLOP ": "wlop", "https://www.artstation.com/wlop": "wlop", "artstation.com/wlop/albums/1": "wlop",
		"https://wlop.artstation.com/": "wlop", "": ""} {
		if got := readArtUser(in); got != want {
			t.Errorf("readArtUser(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestProofs(t *testing.T) {
	apiStatus := 200
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/users/bio":
			w.WriteHeader(apiStatus)
			_, _ = w.Write([]byte(`{"bio":"dev, https://www.stackfolk.org/u/asha","blog":null}`))
		case "/users/readme", "/users/none":
			w.WriteHeader(apiStatus)
			_, _ = w.Write([]byte(`{"bio":null,"blog":""}`))
		case "/readme/readme/HEAD/README.md":
			_, _ = w.Write([]byte("# Hi\nstackfolk.org/u/Asha\n"))
		case "/mira.rss":
			_, _ = w.Write([]byte(artFeed))
		default:
			w.WriteHeader(404)
		}
	}))
	defer site.Close()
	defer func(a, b, c string) { ghAPI, ghRaw, artBase = a, b, c }(ghAPI, ghRaw, artBase)
	ghAPI, ghRaw, artBase = site.URL, site.URL, site.URL
	s, ctx := &Server{}, context.Background()
	for user, want := range map[string]bool{"bio": true, "readme": true, "none": false} {
		if ok, err := s.githubProof(ctx, user, "asha"); ok != want || err != nil {
			t.Errorf("%s: %v %v, want %v", user, ok, err, want)
		}
	}
	if ok, _ := s.githubProof(ctx, "bio", "someone"); ok {
		t.Error("the proof of one member must not work for another")
	}
	apiStatus = 403 // the API is busy: the README still works, and no answer is not a "no"
	if ok, err := s.githubProof(ctx, "readme", "asha"); !ok || err != nil {
		t.Errorf("readme without the API: %v %v", ok, err)
	}
	if ok, err := s.githubProof(ctx, "none", "asha"); ok || err == nil {
		t.Error("a busy API must be an error")
	}
	if a, _, err := fetchArtStation(ctx, "mira"); err != nil || a.Total != 2 {
		t.Errorf("artstation: %v", err)
	}
	if _, _, err := fetchArtStation(ctx, "nobody"); err != errNoArtist {
		t.Errorf("unknown artist: %v", err)
	}
}

func TestTickRules(t *testing.T) {
	d := deeds{Profile: 8, Streak: 14, Shipped: 3, Pictures: 3}
	ready := func(m *member, d deeds) string {
		out := ""
		for _, r := range tickRules(m, d) {
			if r.Ready {
				out += r.Color + " "
			}
		}
		return strings.TrimSpace(out)
	}
	if got := ready(&member{GitHub: "torvalds"}, d); got != "" {
		t.Errorf("GitHub without proof gave %q", got)
	}
	if got := ready(&member{GitHubProven: true}, d); got != "blue" {
		t.Errorf("got %q, want blue", got)
	}
	if got := ready(&member{Art: &artstation{Proven: true, Total: 5}}, d); got != "pink" {
		t.Errorf("got %q, want pink", got)
	}
	if got := ready(&member{Art: &artstation{Total: 50}}, d); got != "" {
		t.Errorf("ArtStation without proof gave %q", got)
	}
	if got := ready(&member{}, deeds{Profile: 8, Streak: 21, Helped: 15, Hosts: 1}); got != "green" {
		t.Errorf("got %q, want green", got)
	}
	if got := ready(&member{GitHubProven: true}, deeds{Profile: 7, Streak: 99, Shipped: 9}); got != "" {
		t.Errorf("an incomplete profile gave %q", got)
	}
}

func TestEarnedMarks(t *testing.T) {
	now := time.Now()
	m := &member{GitHubProven: true}
	m.Marks = earnedMarks(m, deeds{Streak: 8, Likes: 9}, now)
	if len(m.Marks) != 2 || m.Marks[0].ID != "streak" || m.Marks[0].Level != 2 || m.Marks[1].ID != "github" {
		t.Fatalf("marks = %+v", m.Marks)
	}
	// Deleting posts takes nothing away, but a disconnected account does
	m.GitHubProven = false
	m.Marks = earnedMarks(m, deeds{}, now.Add(time.Hour))
	if len(m.Marks) != 1 || m.Marks[0].Level != 2 || !m.Marks[0].At.Equal(now) {
		t.Fatalf("marks = %+v", m.Marks)
	}
	if got := m.shownMarks()[0]["text"]; got != "Active 7 days in a row" {
		t.Fatalf("text = %q", got)
	}
}

func TestComebacks(t *testing.T) {
	days := func(list ...string) (out []activeDay) {
		for _, d := range list {
			out = append(out, activeDay{"2026-" + d, 1})
		}
		return out
	}
	for name, c := range map[string]struct {
		days []activeDay
		want int
	}{
		"nothing":       {nil, 0},
		"new member":    {days("01-01", "01-02", "01-03"), 0},
		"short break":   {days("01-01", "01-14", "01-15", "01-16"), 0},
		"back":          {days("01-01", "01-16", "01-17", "01-18", "01-19"), 1},
		"only two days": {days("01-01", "02-01", "02-02"), 0},
		"twice":         {days("01-01", "02-01", "02-02", "02-03", "04-01", "04-02", "04-03"), 2},
	} {
		if got := comebacks(c.days); got != c.want {
			t.Errorf("%s: %d, want %d", name, got, c.want)
		}
	}
}

func TestLegendCountsOtherBadges(t *testing.T) {
	m := &member{Founder: true, GitHubProven: true}
	d := deeds{Streak: 3, Early: true, Profile: 8, Shipped: 1, Helped: 5, Solved: 1}
	for range 2 { // the crown must not count itself the second time
		m.Marks = earnedMarks(m, d, time.Now())
		if n := len(m.Marks); n != 8 || m.Marks[n-1].ID == "legend" {
			t.Fatalf("team and 7 others: %+v", m.Marks)
		}
	}
	d.Invited = 1
	m.Marks = earnedMarks(m, d, time.Now())
	if last := m.Marks[len(m.Marks)-1]; last.ID != "legend" || last.Level != 1 {
		t.Fatalf("8 others give the crown: %+v", m.Marks)
	}
}
