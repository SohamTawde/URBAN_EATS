package main

import (
	"context"
	"embed"
	"errors"
	"io/fs"
	"log"
	"math"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
	"urbaneats/desktop/internal/bridge"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	opt "go.mongodb.org/mongo-driver/v2/mongo/options"
	"golang.org/x/crypto/bcrypt"
)

//go:embed all:ui all:waiter
var assets embed.FS

var edition = "owner"

const localURI = "mongodb://127.0.0.1:27017"

var offline = errors.New("Cannot reach local MongoDB. Check the MongoDB service and retry.")
var conflict = errors.New("This record has changed. Refresh the workspace and try again.")
var unauthorized = errors.New("Please sign in again.")

func main() {
	if edition == "api" {
		runAPI()
		return
	}
	folder, title := "ui", "Urban Eats - Owner"
	if edition == "waiter" {
		folder = "waiter"
		title = "Urban Eats - Waiter"
	}
	binding := bridge.New(edition)
	ui, err := fs.Sub(assets, folder)
	if err != nil {
		log.Fatal(err)
	}

	err = wails.Run(bridge.Window(binding, &options.App{
		Title: title, Width: 1340, Height: 850, MinWidth: 1000, MinHeight: 650,
		BackgroundColour: options.NewRGB(248, 247, 242),
		AssetServer:      &assetserver.Options{Assets: ui}, Bind: []interface{}{binding},
	}))
	if err != nil {
		log.Fatal(err)
	}
}

type App struct {
	mu                   sync.Mutex
	db                   *mongo.Database
	owner                string
	email                string
	loginRole, loginHash string
	expires              time.Time
	retry                time.Time
	failures             int
}

func (a *App) Login(email, password string) (string, error) {
	return a.login(email, password, bson.A{"OWNER", "ROLE_OWNER"})
}
func (a *App) login(email, password string, roles bson.A) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if time.Now().Before(a.retry) {
		return "", errors.New("Too many attempts. Wait 30 seconds and retry.")
	}
	email = strings.TrimSpace(email)
	if email == "" || len(email) > 254 || len(password) == 0 || len(password) > 72 {
		return "", errors.New("Enter your email and password.")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	var u struct {
		Name, Password, Email, Role string
		Verified                    any `bson:"emailVerified"`
	}
	err := a.db.Collection("users").FindOne(ctx, bson.M{"email": bson.Regex{Pattern: "^" + regexp.QuoteMeta(email) + "$", Options: "i"}, "role": bson.M{"$in": roles}}).Decode(&u)
	if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
		return "", offline
	}
	if err != nil || bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(password)) != nil || (u.Verified != true && u.Verified != "true") {
		a.failures++
		if a.failures >= 5 {
			a.retry = time.Now().Add(30 * time.Second)
			a.failures = 0
		}
		return "", errors.New("Check your email and password. This account must be verified and have access here.")
	}
	a.failures = 0
	a.email = u.Email
	a.loginRole, a.loginHash = u.Role, u.Password
	a.owner = strings.TrimSpace(u.Name)
	if a.owner == "" {
		a.owner = "Urban Eats"
	}
	a.expires = time.Now().Add(8 * time.Hour)
	return a.owner, nil
}
func (a *App) Logout()          { a.mu.Lock(); defer a.mu.Unlock(); a.owner = "" }
func (a *App) authorized() bool { return a.owner != "" && time.Now().Before(a.expires) }

type Line struct {
	Name    string
	Qty     int
	Price   float64
	Options []string `bson:"selectedCustomizations"`
	Note    string   `bson:"specialInstructions"`
}
type Order struct {
	Table           int           `bson:"-"`
	Reference       string        `bson:"userEmail" json:"-"`
	ID              bson.ObjectID `bson:"_id"`
	When            time.Time
	Status, Address string
	Payment         string `bson:"paymentMethod"`
	Note            string `bson:"specialInstructions"`
	Items           []Line
	Total           float64
}
type Dish struct {
	ID                  bson.ObjectID `bson:"_id"`
	Name, Category, Img string
	Price               float64
	Eta                 int
	Veg                 bool
	Available           *bool
	Revision            int64 `bson:"deskRevision"`
}
type Booking struct {
	ID                       bson.ObjectID `bson:"_id"`
	Type                     string        `bson:"bookingType"`
	Date, Time, Status, Hall string
	Guests                   int
	Seats                    []string
}
type Review struct {
	ID                   bson.ObjectID `bson:"_id"`
	Name, Message, Reply string
	Rating               int
	When                 time.Time
}
type Snapshot struct {
	Orders   []Order
	Menu     []Dish
	Bookings []Booking
	Reviews  []Review
}

func readRows[T any](ctx context.Context, db *mongo.Database, name, field string, direction, limit int64, out *[]T) error {
	cur, err := db.Collection(name).Find(ctx, bson.D{}, opt.Find().SetSort(bson.D{{Key: field, Value: direction}, {Key: "_id", Value: direction}}).SetLimit(limit))
	if err != nil {
		return offline
	}
	defer cur.Close(ctx)
	*out = []T{}
	if err = cur.All(ctx, out); err != nil {
		return errors.New("Could not read " + name + ". Check the local data format.")
	}
	return nil
}
func (a *App) Workspace() (Snapshot, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	var s Snapshot
	if !a.authorized() {
		return s, unauthorized
	}
	ctx, cancel := context.WithTimeout(context.Background(), 7*time.Second)
	defer cancel()
	if err := readRows(ctx, a.db, "orders", "when", -1, 0, &s.Orders); err != nil {
		return Snapshot{}, err
	}
	if err := readRows(ctx, a.db, "foods", "name", 1, 0, &s.Menu); err != nil {
		return Snapshot{}, err
	}
	if err := readRows(ctx, a.db, "seat_bookings", "date", -1, 0, &s.Bookings); err != nil {
		return Snapshot{}, err
	}
	if err := readRows(ctx, a.db, "feedbacks", "when", -1, 0, &s.Reviews); err != nil {
		return Snapshot{}, err
	}
	identifyTables(s.Orders)
	return s, nil
}

func update(c *mongo.Collection, filter, fields bson.M) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	res, err := c.UpdateOne(ctx, filter, bson.M{"$set": fields})
	if err != nil {
		return offline
	}
	if res.MatchedCount != 1 {
		return conflict
	}
	return nil
}
func (a *App) Advance(id, previous string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.authorized() {
		return unauthorized
	}
	oid, err := bson.ObjectIDFromHex(id)
	if err != nil {
		return conflict
	}
	next := map[string]string{"PENDING": "PREPARING", "PLACED": "PREPARING", "PREPARING": "OUT_FOR_DELIVERY", "OUT_FOR_DELIVERY": "DELIVERED"}[strings.ToUpper(strings.TrimSpace(previous))]
	if next == "" {
		return errors.New("This ticket cannot advance.")
	}
	return update(a.db.Collection("orders"), bson.M{"_id": oid, "status": previous}, bson.M{"status": next})
}

// Explicitly update only editable fields. Preserve images, ratings, options and ingredients.
func (a *App) SaveDish(id, name, category string, price float64, eta int, veg, available bool, revision int64) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.authorized() {
		return unauthorized
	}
	name = strings.TrimSpace(name)
	category = strings.TrimSpace(category)
	if name == "" || category == "" || utf8.RuneCountInString(name) > 90 || utf8.RuneCountInString(category) > 50 ||
		math.IsNaN(price) || price <= 0 || price > 100000 || math.Abs(price*100-math.Round(price*100)) > 0.000001 || eta < 1 || eta > 360 || revision < 0 {
		return errors.New("Enter a name, category, valid rupee amount and 1–360 minutes.")
	}
	fields := bson.M{"name": name, "category": category, "price": price, "eta": eta, "veg": veg, "available": available, "deskRevision": revision + 1}
	c := a.db.Collection("foods")
	if id == "" {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		fields["_class"] = "com.Javadine.model.Food"
		fields["rating"] = 0.0
		fields["ratingCount"] = 0
		fields["img"] = ""
		if _, err := c.InsertOne(ctx, fields); err != nil {
			return offline
		}
		return nil
	}
	oid, err := bson.ObjectIDFromHex(id)
	if err != nil {
		return conflict
	}
	filter := bson.M{"_id": oid, "deskRevision": revision}
	if revision == 0 {
		filter["deskRevision"] = bson.M{"$in": bson.A{0, nil}}
	}
	return update(c, filter, fields)
}
func (a *App) Reply(id, message string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.authorized() {
		return unauthorized
	}
	oid, err := bson.ObjectIDFromHex(id)
	message = strings.TrimSpace(message)
	if err != nil || message == "" || utf8.RuneCountInString(message) > 1000 {
		return errors.New("Enter a reply with up to 1,000 characters.")
	}
	return update(a.db.Collection("feedbacks"), bson.M{"_id": oid, "reply": bson.M{"$in": bson.A{nil, ""}}}, bson.M{"reply": message, "replyBy": a.owner, "replyWhen": time.Now().UTC()})
}
