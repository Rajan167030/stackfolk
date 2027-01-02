package api

import (
	"context"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Ticks and earned badges. Nobody can buy or ask for these: the server works them out from what a member did.
//
// A member has one tick at most:
//   gold   the Stackfolk team; set in the admin panel, never earned
//   blue   builders, with GitHub
//   pink   artists, with ArtStation
//   green  people who keep the community going
//
// Earned badges ("marks") are separate from the ones in the shop. Anyone can have all of them, and some have levels.

// official is "team" for the Stackfolk team and "org" for @stackfolk. It belongs to the account, not to the
// username, which can change hands.
func (m *member) official() string {
	switch {
	case m.ID == officialID:
		return "org"
	case m.Founder || m.Team:
		return "team"
	}
	return ""
}

func (m *member) tick() string {
	if m.official() != "" {
		return "gold"
	}
	return m.Tick
}

/* ── What counts ── */

type deeds struct {
	Profile  int // parts that are filled in, out of profileParts
	Streak   int // longest, in days
	Shipped  int
	Pictures int
	Helped   int // posts of others they replied to
	Solved   int // replies that were chosen as the answer
	Likes    int // from others
	Attended int
	Hosts    int // their approved communities
	Early    bool

	TopPost   int // most likes on one post, from others
	Night     int // posts and replies between midnight and 4 in the morning, in Indian time
	At404     int // posts and replies at 4:04
	Comebacks int
	Followers int
	Invited   int // friends who joined with their link and became active
	Days      int // since they joined
	Badges    int // earned ones, without the two that do not count
}

const (
	profileParts = 8
	earlyMembers = 100
)

func (m *member) profileDone() int {
	n := 0
	for _, has := range []bool{m.Avatar != "", m.Cover != "", m.Role != "", m.Headline != "", m.Bio != "",
		len(m.Experience)+len(m.Education) > 0, len(m.Stack) > 0, m.City != ""} {
		if has {
			n++
		}
	}
	return n
}

// deedsOf counts everything. Days from GitHub and ArtStation only count here once the account is proven to be
// theirs, or anybody could connect a famous name and have a year's streak.
func (s *Server) deedsOf(ctx context.Context, m *member) (d deeds, err error) {
	d.Profile = m.profileDone()
	d.Days = int(time.Since(m.CreatedAt).Hours() / 24)
	var wg sync.WaitGroup
	errs := make([]error, 7)
	run := func(i int, f func() error) {
		wg.Add(1)
		go func() {
			defer wg.Done()
			errs[i] = f()
		}()
	}
	run(0, func() error {
		days, err := s.postDays(ctx, m)
		d.Comebacks = comebacks(days)
		if m.GitHubProven {
			days = mergeDays(days, m.GitHubDays)
		}
		if m.Art != nil && m.Art.Proven {
			days = mergeDays(days, m.Art.Days)
		}
		_, d.Streak = streaks(days, time.Now())
		return err
	})
	run(1, func() error { return s.countPosts(ctx, m, &d) })
	run(2, func() error {
		n, err := s.db.registrations.CountDocuments(ctx, bson.M{"memberId": m.ID, "checkedInAt": bson.M{"$ne": nil}})
		d.Attended = int(n)
		return err
	})
	run(3, func() error {
		n, err := s.db.communities.CountDocuments(ctx, bson.M{"ownerId": m.ID, "status": "approved"})
		d.Hosts = int(n)
		return err
	})
	run(4, func() error {
		n, err := s.db.members.CountDocuments(ctx, bson.M{"createdAt": bson.M{"$lt": m.CreatedAt}}, options.Count().SetLimit(earlyMembers))
		d.Early = n < earlyMembers
		return err
	})
	run(5, func() error {
		n, err := s.db.follows.CountDocuments(ctx, bson.M{"to": m.ID})
		d.Followers = int(n)
		return err
	})
	run(6, func() error {
		n, err := s.db.members.CountDocuments(ctx, bson.M{"invitedBy": m.ID, "inviteDone": true, "blocked": false})
		d.Invited = int(n)
		return err
	})
	wg.Wait()
	for _, e := range errs {
		if e != nil {
			return d, e
		}
	}
	return d, nil
}

// comebacks counts how often someone was away for two weeks or more and then active three days in a row.
func comebacks(days []activeDay) int {
	n, run, back := 0, 0, false
	var last time.Time
	for _, d := range days {
		day, err := time.Parse(dayShape, d.Day)
		if err != nil {
			continue
		}
		gap := int(day.Sub(last).Hours() / 24)
		switch {
		case last.IsZero():
			run = 1
		case gap == 1:
			run++
		default:
			run, back = 1, gap > 14
		}
		if back && run == 3 {
			n++
			back = false
		}
		last = day
	}
	return n
}

func (s *Server) countPosts(ctx context.Context, m *member, d *deeds) error {
	list, err := find[post](ctx, s.db.posts, bson.M{"authorId": m.ID, "hidden": false},
		options.Find().SetProjection(bson.M{"kind": 1, "replyTo": 1, "image": 1, "likes": 1, "createdAt": 1}))
	if err != nil || len(list) == 0 {
		return err
	}
	ids, replies, own, helped := []string{}, []string{}, map[string]bool{}, map[string]bool{}
	for _, p := range list {
		own[p.ID] = true
		ids = append(ids, p.ID)
		d.Likes += p.Likes
		at := p.CreatedAt.In(ist)
		d.Night += yes(at.Hour() < 4)
		d.At404 += yes(at.Hour()%12 == 4 && at.Minute() == 4)
	}
	for _, p := range list {
		if p.ReplyTo != "" {
			replies = append(replies, p.ID)
			if !own[p.ReplyTo] {
				helped[p.ReplyTo] = true
			}
			continue
		}
		if p.Kind == "shipped" {
			d.Shipped++
		}
		if p.Image != "" {
			d.Pictures++
		}
	}
	d.Helped = len(helped)
	mine, err := find[like](ctx, s.db.likes, bson.M{"memberId": m.ID, "postId": bson.M{"$in": ids}})
	if err != nil {
		return err
	}
	d.Likes -= len(mine)
	for _, p := range list {
		d.TopPost = max(d.TopPost, p.Likes-yes(slices.ContainsFunc(mine, func(l like) bool { return l.PostID == p.ID })))
	}
	if len(replies) > 0 {
		solved, err := s.db.posts.CountDocuments(ctx, bson.M{"solvedReplyId": bson.M{"$in": replies}, "authorId": bson.M{"$ne": m.ID}})
		if err != nil {
			return err
		}
		d.Solved = int(solved)
	}
	return nil
}

/* ── The ticks ── */

type step struct {
	ID   string `json:"id"`
	Text string `json:"text"`
	Have int    `json:"have"`
	Need int    `json:"need"`
}

type tickRule struct {
	Color string `json:"color"`
	Steps []step `json:"steps"`
	Ready bool   `json:"ready"`
}

func yes(ok bool) int {
	if ok {
		return 1
	}
	return 0
}

func tickRules(m *member, d deeds) []tickRule {
	artworks, artist := 0, m.Art != nil && m.Art.Proven
	if artist {
		artworks = m.Art.Total
	}
	profile := step{"profile", "Complete your profile", d.Profile, profileParts}
	streak := func(n int) step { return step{"streak", fmt.Sprintf("Reach a %d-day streak", n), d.Streak, n} }
	list := []tickRule{
		{Color: "blue", Steps: []step{profile, {"github", "Connect GitHub and confirm it is yours", yes(m.GitHubProven), 1},
			streak(14), {"shipped", "Share 3 Shipped posts", d.Shipped, 3}}},
		{Color: "pink", Steps: []step{profile, {"artstation", "Connect ArtStation and confirm it is yours", yes(artist), 1},
			{"artworks", "Have 5 artworks on ArtStation", artworks, 5}, streak(7), {"pictures", "Share 3 posts with a picture", d.Pictures, 3}}},
		{Color: "green", Steps: []step{profile, streak(21), {"helped", "Reply to 15 posts by other people", d.Helped, 15},
			{"events", "Attend an event, or run a community", d.Attended + d.Hosts, 1}}},
	}
	for i := range list {
		list[i].Ready = true
		for j := range list[i].Steps {
			x := &list[i].Steps[j]
			x.Have = min(x.Have, x.Need)
			list[i].Ready = list[i].Ready && x.Have == x.Need
		}
	}
	return list
}

/* ── The badges ── */

type mark struct {
	ID    string    `bson:"id" json:"id"`
	Level int       `bson:"level" json:"level"` // from 1
	At    time.Time `bson:"at" json:"at"`
}

type markRule struct {
	ID     string
	Name   string
	Levels []int
	Text   string // %d is what the level needs
	Count  func(m *member, d deeds) int
	Linked bool // goes away when it is no longer true
	Secret bool // nobody is told how to get it
}

var markRules = []markRule{
	{"team", "Stackfolk team", []int{1}, "Works on Stackfolk", func(m *member, _ deeds) int { return yes(m.official() == "team") }, true, false},
	{"streak", "On fire", []int{3, 7, 30, 100, 365}, "Active %d days in a row", func(_ *member, d deeds) int { return d.Streak }, false, false},
	{"early", "Early folk", []int{1}, "One of the first 100 members", func(_ *member, d deeds) int { return yes(d.Early) }, false, false},
	{"profile", "All set", []int{1}, "Completed their profile", func(_ *member, d deeds) int { return yes(d.Profile == profileParts) }, false, false},
	{"github", "Coder", []int{1}, "Confirmed their GitHub account", func(m *member, _ deeds) int { return yes(m.GitHubProven) }, true, false},
	{"artstation", "Artist", []int{1}, "Confirmed their ArtStation account", func(m *member, _ deeds) int { return yes(m.Art != nil && m.Art.Proven) }, true, false},
	{"shipper", "Shipper", []int{1, 5, 20}, "Shipped posts: %d", func(_ *member, d deeds) int { return d.Shipped }, false, false},
	{"helper", "Helping hand", []int{5, 25, 100}, "Replied to %d posts by others", func(_ *member, d deeds) int { return d.Helped }, false, false},
	{"solver", "Problem solver", []int{1, 5, 20}, "Answers chosen as the solution: %d", func(_ *member, d deeds) int { return d.Solved }, false, false},
	{"loved", "Crowd favourite", []int{10, 50, 250}, "Got %d likes", func(_ *member, d deeds) int { return d.Likes }, false, false},
	{"events", "Shows up", []int{1, 5, 15}, "Events attended: %d", func(_ *member, d deeds) int { return d.Attended }, false, false},
	{"magnet", "Magnet", []int{1, 3, 10, 25, 50}, "Friends who joined with their invite: %d", func(_ *member, d deeds) int { return d.Invited }, false, false},
	{"gravity", "Gravity", []int{10, 50, 250, 1000}, "Has %d followers", func(_ *member, d deeds) int { return d.Followers }, false, false},
	{"comet", "Comet", []int{5, 25, 100}, "One post with %d likes", func(_ *member, d deeds) int { return d.TopPost }, false, false},
	{"owl", "Night owl", []int{5, 25, 100}, "Posted or replied %d times after midnight", func(_ *member, d deeds) int { return d.Night }, false, false},
	{"phoenix", "Phoenix", []int{1}, "Came back after two weeks away, with a 3-day streak", func(_ *member, d deeds) int { return d.Comebacks }, false, false},
	{"time", "Time traveller", []int{30, 100, 365}, "A member for %d days", func(_ *member, d deeds) int { return d.Days }, false, false},
	{"host", "Host", []int{1}, "Runs a community", func(_ *member, d deeds) int { return d.Hosts }, false, false},
	{"notfound", "Found at 4:04", []int{1}, "Posted at exactly 4:04", func(_ *member, d deeds) int { return d.At404 }, false, true},
	{"legend", "Living legend", []int{8, 12, 16}, "Earned %d badges", func(_ *member, d deeds) int { return d.Badges }, false, false}, // the last one, because it counts the others
}

// The badges that are not counted for the crown: one cannot be earned, the other is the crown itself
func countMarks(list []mark) int {
	n := 0
	for _, x := range list {
		n += yes(x.ID != "team" && x.ID != "legend")
	}
	return n
}

func (r markRule) text(level int) string {
	if strings.Contains(r.Text, "%d") {
		return fmt.Sprintf(r.Text, r.Levels[level-1])
	}
	return r.Text
}

func (r markRule) level(count int) int {
	n := 0
	for n < len(r.Levels) && count >= r.Levels[n] {
		n++
	}
	return n
}

// earnedMarks keeps what was earned before, and adds what is new.
func earnedMarks(m *member, d deeds, now time.Time) []mark {
	out := []mark{}
	for _, rule := range markRules {
		var had mark
		if i := slices.IndexFunc(m.Marks, func(x mark) bool { return x.ID == rule.ID }); i >= 0 {
			had = m.Marks[i]
		}
		d.Badges = countMarks(out)
		level := rule.level(rule.Count(m, d))
		if level > had.Level || (rule.Linked && level == 0) {
			had = mark{rule.ID, level, now}
		}
		if had.Level > 0 {
			out = append(out, had)
		}
	}
	return out
}

// shownMarks is what everyone sees on a profile.
func (m *member) shownMarks() []object {
	out := []object{}
	for _, rule := range markRules {
		for _, x := range m.Marks {
			if x.ID == rule.ID && x.Level >= 1 && x.Level <= len(rule.Levels) {
				out = append(out, object{"id": x.ID, "name": rule.Name, "level": x.Level, "levels": len(rule.Levels), "text": rule.text(x.Level), "at": iso(&x.At)})
			}
		}
	}
	return out
}

/* ── Giving them ── */

// reward brings someone's tick and badges up to date. The first tick they earn is given at once.
func (s *Server) reward(ctx context.Context, m *member) (deeds, error) {
	s.trySettleInvite(ctx, m)
	d, err := s.deedsOf(ctx, m)
	if err != nil {
		return d, err
	}
	now := time.Now().Truncate(time.Millisecond)
	marks := earnedMarks(m, d, now)
	if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"marks": marks, "marksAt": now}}); err != nil {
		return d, err
	}
	m.Marks, m.MarksAt = marks, &now
	if m.tick() == "" {
		for _, rule := range tickRules(m, d) {
			if rule.Ready {
				return d, s.setTick(ctx, m, rule.Color)
			}
		}
	}
	return d, nil
}

// rewardSometimes is for pages that only show the result.
func (s *Server) rewardSometimes(ctx context.Context, m *member) {
	if m.MarksAt != nil && time.Since(*m.MarksAt) < 10*time.Minute {
		return
	}
	if _, err := s.reward(ctx, m); err != nil {
		log.Printf("badges of %s: %v", m.ID, err)
	}
}

func (s *Server) setTick(ctx context.Context, m *member, color string) error {
	if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": bson.M{"tick": color}}); err != nil {
		return err
	}
	m.Tick = color
	s.cardCache.del(m.Handle)
	s.aroundCache.del("public")
	return nil
}

// dropTick takes a tick away when the account it was earned with is gone.
func (s *Server) dropTick(ctx context.Context, m *member, color string) error {
	s.cardCache.del(m.Handle)
	if m.Tick == color {
		if err := s.setTick(ctx, m, ""); err != nil {
			return err
		}
	}
	_, err := s.reward(ctx, m)
	return err
}

func (s *Server) myTicks(r *request, m *member) error {
	d, err := s.reward(r.Context(), m)
	if err != nil {
		return err
	}
	return s.showTicks(r, m, d)
}

func (s *Server) showTicks(r *request, m *member, d deeds) error {
	marks := make([]object, len(markRules))
	d.Badges = countMarks(m.Marks)
	for i, rule := range markRules {
		level := 0
		for _, x := range m.Marks {
			if x.ID == rule.ID {
				level = min(x.Level, len(rule.Levels))
			}
		}
		next := min(level+1, len(rule.Levels))
		marks[i] = object{"id": rule.ID, "name": rule.Name, "level": level, "levels": len(rule.Levels),
			"text": rule.text(max(level, 1)), "next": rule.text(next),
			"have": min(rule.Count(m, d), rule.Levels[next-1]), "need": rule.Levels[next-1]}
		if rule.Secret && level == 0 {
			marks[i]["name"], marks[i]["text"], marks[i]["next"] = "???", "", "A secret. Be awake at the right moment."
		}
	}
	return r.json(200, object{"user": m.own(), "tick": m.tick(), "ticks": tickRules(m, d), "marks": marks})
}

// chooseTick is for someone who earned more than one.
func (s *Server) chooseTick(r *request, m *member) error {
	if m.official() != "" {
		return fail(409, "You are on the Stackfolk team, so your tick is gold.")
	}
	d, err := s.reward(r.Context(), m)
	if err != nil {
		return err
	}
	color := str(r.body["tick"])
	i := slices.IndexFunc(tickRules(m, d), func(t tickRule) bool { return t.Color == color && t.Ready })
	if i < 0 {
		return fail(409, "You have not earned this tick yet.")
	}
	if err := s.setTick(r.Context(), m, color); err != nil {
		return err
	}
	return s.showTicks(r, m, d)
}

/* ── Proof that a GitHub or ArtStation account is theirs ── */

// proofIn looks for the address of their profile here in a text that only the owner of the account can change.
func proofIn(text, handle string) bool {
	return regexp.MustCompile(`(?i)stackfolk\.org/u/` + regexp.QuoteMeta(handle) + `(?:[^a-z0-9_]|$)`).MatchString(text)
}

var (
	ghAPI = "https://api.github.com"
	ghRaw = "https://raw.githubusercontent.com"
)

// githubProof reads the bio and website, and then the README on the profile, which also works when the API is busy.
func (s *Server) githubProof(ctx context.Context, username, handle string) (bool, error) {
	var user struct {
		Bio  string `json:"bio"`
		Blog string `json:"blog"`
	}
	apiErr := s.ghGetJSON(ctx, ghAPI+"/users/"+url.PathEscape(username), &user)
	if apiErr == nil && (proofIn(user.Bio, handle) || proofIn(user.Blog, handle)) {
		return true, nil
	}
	name := url.PathEscape(username)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, ghRaw+"/"+name+"/"+name+"/HEAD/README.md", nil)
	if err != nil {
		return false, err
	}
	resp, err := ghHTTP.Do(req)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusOK {
		text, err := io.ReadAll(io.LimitReader(resp.Body, 512<<10))
		if err != nil {
			return false, err
		}
		if proofIn(string(text), handle) {
			return true, nil
		}
	}
	return false, apiErr
}

func (s *Server) confirmAccount(r *request, m *member) error {
	ctx, art := r.Context(), strings.Contains(r.URL.Path, "/artstation/")
	site, username, field, flag := "GitHub", m.GitHub, "github", "githubProven"
	if art {
		site, username, field, flag = "ArtStation", "", "art.username", "art.proven"
		if m.Art != nil {
			username = m.Art.Username
		}
	}
	if username == "" {
		return fail(400, "Connect your "+site+" account first.")
	}
	if _, err := s.rateLimit(ctx, "proof:"+m.ID, 15, 60, "Too many tries. Please wait an hour."); err != nil {
		return err
	}
	taken, err := s.db.members.CountDocuments(ctx, bson.M{"_id": bson.M{"$ne": m.ID}, flag: true,
		field: bson.M{"$regex": "^" + regexp.QuoteMeta(username) + "$", "$options": "i"}})
	if err != nil {
		return err
	}
	if taken > 0 {
		return fail(409, "Another member already confirmed this "+site+" account.")
	}
	var ok bool
	if art {
		var headline string
		if _, headline, err = fetchArtStation(ctx, username); err == nil {
			ok = proofIn(headline, m.Handle)
		}
	} else {
		ok, err = s.githubProof(ctx, username, m.Handle)
	}
	if !ok && err != nil {
		return fail(502, site+" did not answer. Please try again in a few minutes.")
	}
	if !ok {
		where := "your GitHub bio, website or profile README"
		if art {
			where = "your ArtStation headline"
		}
		return fail(422, fmt.Sprintf("We did not find stackfolk.org/u/%s in %s. After you save it there, it can take a few minutes to show.", m.Handle, where))
	}
	done, err := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID, field: username}, bson.M{"$set": bson.M{flag: true}})
	if err != nil {
		return err
	}
	if done.MatchedCount == 0 {
		return fail(409, "Your "+site+" account changed in the meantime. Please try again.")
	}
	if art {
		m.Art.Proven = true
	} else {
		m.GitHubProven = true
	}
	if _, err := s.reward(ctx, m); err != nil {
		return err
	}
	return r.json(200, object{"user": m.own()})
}

/* ── The Stackfolk team ── */

// teamHandles is for names in the text of posts, where only the username is known.
func (s *Server) teamHandles(ctx context.Context) []string {
	if c, hit := s.aroundCache.get("team"); hit {
		return c["handles"].([]string)
	}
	list, err := find[member](ctx, s.db.members, bson.M{"blocked": false, "$or": bson.A{bson.M{"team": true}, bson.M{"founder": true}}},
		options.Find().SetProjection(bson.M{"handle": 1}))
	if err != nil {
		log.Printf("team: %v", err)
		return []string{}
	}
	out := []string{}
	for _, m := range list {
		out = append(out, m.Handle)
	}
	s.aroundCache.set("team", object{"handles": out}, time.Minute)
	return out
}

// setTeam gives or takes the gold tick, from the admin panel.
func (s *Server) setTeam(r *request) error {
	ctx, team := r.Context(), r.body.truthy("team")
	var m member
	err := s.db.members.FindOneAndUpdate(ctx, bson.M{"_id": r.id}, bson.M{"$set": bson.M{"team": team}, "$unset": bson.M{"marksAt": ""}}).Decode(&m)
	if err != nil {
		return fail(404, noMember)
	}
	s.cardCache.del(m.Handle)
	s.aroundCache.del("public")
	s.aroundCache.del("team")
	return r.json(200, object{"team": team})
}
