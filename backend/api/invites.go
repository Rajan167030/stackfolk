package api

import (
	"context"
	"errors"
	"log"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Invites. Everyone has a link, /invite/<username>. Email addresses are not verified, so an account alone is worth
// nothing: both get their coins when the friend has a picture and a text about themselves, and posted or
// replied on a few different days.

const (
	inviteCoins    = 50 // for the one who invites; an event gives 100
	invitedCoins   = 25 // for the friend
	inviteDays     = 3
	invitesPerTime = 20 // with coins, in 30 days. More still count for the badge.
)

// invitedBy finds who sent the link, for the sign-up form. A wrong name must not stop anyone from joining.
func (s *Server) invitedBy(ctx context.Context, in input) *member {
	handle := cut(trim(str(in["invitedBy"])), 20)
	if handle == "" {
		return nil
	}
	m, err := s.memberByHandle(ctx, handle)
	if err != nil {
		return nil
	}
	return m
}

// settleInvite gives the coins once the invited friend is active. It does nothing for everyone else.
func (s *Server) settleInvite(ctx context.Context, friend *member) error {
	if friend.InvitedBy == "" || friend.InviteDone || friend.Blocked || friend.Avatar == "" || friend.Bio == "" {
		return nil
	}
	days, err := s.postDays(ctx, friend)
	if err != nil || len(days) < inviteDays {
		return err
	}
	settled := false
	err = s.db.transaction(ctx, func(ctx context.Context) error {
		settled = false
		now, err := s.db.lockMember(ctx, friend.ID)
		if err != nil || now.InviteDone || now.Blocked {
			return err
		}
		if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": friend.ID}, bson.M{"$set": bson.M{"inviteDone": true}}); err != nil {
			return err
		}
		host, err := s.db.lockMember(ctx, friend.InvitedBy)
		if errors.Is(err, mongo.ErrNoDocuments) || (err == nil && host.Blocked) {
			return nil // whoever invited them is gone
		}
		if err != nil {
			return err
		}
		recent, err := s.db.coins.CountDocuments(ctx, bson.M{"memberId": host.ID, "_id": bson.M{"$regex": "^invite:"}, "createdAt": bson.M{"$gt": time.Now().AddDate(0, 0, -30)}})
		if err != nil {
			return err
		}
		if recent < invitesPerTime {
			if err := s.db.moveCoins(ctx, coinEntry{ID: "invite:" + friend.ID, MemberID: host.ID, Amount: inviteCoins, Reason: "Invited " + friend.Name}, inviteCoins); err != nil {
				return err
			}
		}
		// Their badge is worked out again the next time someone sees their profile
		if _, err := s.db.members.UpdateOne(ctx, bson.M{"_id": host.ID}, bson.M{"$unset": bson.M{"marksAt": ""}}); err != nil {
			return err
		}
		settled = true
		return s.db.moveCoins(ctx, coinEntry{ID: "invited:" + friend.ID, MemberID: friend.ID, Amount: invitedCoins, Reason: "Joined with an invite from " + host.Name}, invitedCoins)
	})
	if err != nil {
		return err
	}
	friend.InviteDone = true
	if settled {
		friend.Coins += invitedCoins
		friend.Earned += invitedCoins
		return s.notify(ctx, "invite:"+friend.ID, friend.InvitedBy, "invite", friend.ID, "")
	}
	return nil
}

// trySettleInvite is for requests that are about something else, and must not fail because of this.
func (s *Server) trySettleInvite(ctx context.Context, friend *member) {
	if err := s.settleInvite(ctx, friend); err != nil {
		log.Printf("invite of %s: %v", friend.ID, err)
	}
}

// undoInvite takes the coins back from whoever invited a member that is now blocked.
func (s *Server) undoInvite(ctx context.Context, friendID string) error {
	return s.db.transaction(ctx, func(ctx context.Context) error {
		var given coinEntry
		err := s.db.coins.FindOneAndDelete(ctx, bson.M{"_id": "invite:" + friendID}).Decode(&given)
		if errors.Is(err, mongo.ErrNoDocuments) {
			return nil
		}
		if err != nil {
			return err
		}
		_, err = s.db.members.UpdateOne(ctx, bson.M{"_id": given.MemberID}, bson.M{"$inc": bson.M{"coins": -given.Amount, "earned": -given.Amount}})
		return err
	})
}

func (s *Server) myInvites(r *request, m *member) error {
	ctx := r.Context()
	list, err := find[member](ctx, s.db.members, bson.M{"invitedBy": m.ID, "blocked": false},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}).SetLimit(50))
	if err != nil {
		return err
	}
	done, err := s.db.members.CountDocuments(ctx, bson.M{"invitedBy": m.ID, "blocked": false, "inviteDone": true})
	if err != nil {
		return err
	}
	total, err := s.db.members.CountDocuments(ctx, bson.M{"invitedBy": m.ID, "blocked": false})
	if err != nil {
		return err
	}
	given, err := find[coinEntry](ctx, s.db.coins, bson.M{"memberId": m.ID, "_id": bson.M{"$regex": "^invite:"}})
	if err != nil {
		return err
	}
	coins := 0
	for _, e := range given {
		coins += e.Amount
	}
	friends := make([]object, len(list))
	for i := range list {
		f, days := &list[i], inviteDays
		if !f.InviteDone {
			active, err := s.postDays(ctx, f)
			if err != nil {
				return err
			}
			days = min(len(active), inviteDays)
		}
		friends[i] = object{"person": f.card(), "done": f.InviteDone, "profile": f.InviteDone || (f.Avatar != "" && f.Bio != ""), "days": days}
	}
	return r.json(200, object{"handle": m.Handle, "coins": inviteCoins, "friendCoins": invitedCoins, "needDays": inviteDays,
		"limit": invitesPerTime, "done": done, "total": total, "earned": coins, "friends": friends})
}

func (s *Server) shareInvite(r *request) error {
	m, err := s.memberByHandle(r.Context(), r.id)
	if err != nil {
		return missing(r, err)
	}
	return r.preview(newPreview(m.Name+" invited you to Stackfolk", "Join the social network for builders. Share what you make, keep your streak, earn badges and meet people near you.", "/invite/"+m.Handle, m.Avatar))
}
