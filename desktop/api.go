package main

import (
	"context"
	"crypto/rand"
	"embed"
	"encoding/json"
	"errors"
	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	opt "go.mongodb.org/mongo-driver/v2/mongo/options"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

//go:embed cmd/guest/ui
var customerUI embed.FS

type payload struct {
	Email, Password, ID, Name, Category, Message, Previous, Address, Date, Time, Revision string
	Price                                                                                 float64
	Version, Total                                                                        int64
	Eta, Guests, Table                                                                    int
	Available, Veg                                                                        bool
	Lines                                                                                 []RequestItem
	IDs                                                                                   []string
}
type apiSession struct {
	role string
	app  *App
}
type server struct {
	db       *mongo.Database
	mu       sync.Mutex
	sessions map[string]apiSession
	attempts map[string][]time.Time
	revision string
	changed  chan struct{}
}

func newServer(db *mongo.Database) *server {
	return &server{db: db, sessions: make(map[string]apiSession), attempts: make(map[string][]time.Time), revision: rand.Text(), changed: make(chan struct{})}
}
func (s *server) signal() {
	s.mu.Lock()
	defer s.mu.Unlock()
	close(s.changed)
	s.changed = make(chan struct{})
	s.revision = rand.Text()
}

// Cursors carry no order, reservation or identity data. Each client reloads only its own view.
func (s *server) watch(ctx context.Context, last string) string {
	s.mu.Lock()
	changed, rev := s.changed, s.revision
	s.mu.Unlock()
	if rev == last {
		select {
		case <-changed:
		case <-time.After(19 * time.Second):
		case <-ctx.Done():
		}
		s.mu.Lock()
		rev = s.revision
		s.mu.Unlock()
	}
	return rev
}

var throttled = errors.New("Too many attempts. Try again in a minute.")

func (s *server) allow(key string, limit int) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	for k, t := range s.attempts {
		if now.Sub(t[len(t)-1]) > time.Minute {
			delete(s.attempts, k)
		}
	}
	t := s.attempts[key]
	for len(t) > 0 && now.Sub(t[0]) > time.Minute {
		t = t[1:]
	}
	if len(t) >= limit || len(s.attempts) > 4096 {
		return false
	}
	s.attempts[key] = append(t, now)
	return true
}
func (s *server) login(w http.ResponseWriter, r *http.Request, role string, p payload) (string, error) {
	if len(p.Email) > 254 || len(p.Password) > 72 {
		return "", unauthorized
	}
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	if !s.allow("ip:"+ip, 60) || !s.allow("user:"+strings.ToLower(strings.TrimSpace(p.Email)), 10) {
		return "", throttled
	}
	a := &App{db: s.db}
	var name string
	var err error
	switch role {
	case "owner":
		name, err = a.Login(p.Email, p.Password)
	case "waiter":
		name, err = (&Waiter{auth: a}).Login(p.Email, p.Password)
	case "customer":
		name, err = a.login(p.Email, p.Password, bson.A{"USER", "ROLE_USER", "CUSTOMER", "ROLE_CUSTOMER"})
	default:
		return "", unauthorized
	}
	if err != nil {
		return "", err
	}
	token := rand.Text() + rand.Text()
	s.mu.Lock()
	for k, v := range s.sessions {
		if time.Now().After(v.app.expires) {
			delete(s.sessions, k)
		}
	}
	if old, e := r.Cookie("urban_" + role); e == nil {
		delete(s.sessions, old.Value)
	}
	s.sessions[token] = apiSession{role, a}
	s.mu.Unlock()
	setCookie(w, role, token, 28800)
	return name, nil
}
func setCookie(w http.ResponseWriter, role, token string, age int) {
	http.SetCookie(w, &http.Cookie{Name: "urban_" + role, Path: "/api/" + role + "/", Value: token, MaxAge: age, HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: strings.HasPrefix(os.Getenv("URBAN_ORIGIN"), "https://")})
}
func (s *server) process(w http.ResponseWriter, r *http.Request, role, action string, p payload) (any, error) {
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	if action == "watch" {
		return s.watch(r.Context(), p.Revision), nil
	}
	if action == "login" {
		return s.login(w, r, role, p)
	}
	if role == "customer" && action == "menu" {
		return queryRows[Dish](ctx, s.db, "foods", bson.M{"available": bson.M{"$ne": false}}, "name", 0)
	}
	c, e := r.Cookie("urban_" + role)
	if e != nil {
		if action == "logout" || (role == "customer" && action == "session") {
			return nil, nil
		}
		return nil, unauthorized
	}
	s.mu.Lock()
	sess, ok := s.sessions[c.Value]
	if action == "logout" {
		delete(s.sessions, c.Value)
	}
	s.mu.Unlock()
	if action == "logout" {
		setCookie(w, role, "", -1)
		return nil, nil
	}
	if !ok || role != sess.role || !sess.app.authorized() {
		if role == "customer" && action == "session" {
			return nil, nil
		}
		return nil, unauthorized
	}
	a := sess.app
	// Recheck account state on each protected request, including password rotation.
	var current struct {
		Password, Role string
		Verified       any `bson:"emailVerified"`
	}
	err := s.db.Collection("users").FindOne(ctx, bson.M{"email": a.email},
		opt.FindOne().SetProjection(bson.M{"password": 1, "role": 1, "emailVerified": 1})).Decode(&current)
	if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
		return nil, offline
	}
	if err != nil || current.Role != a.loginRole || current.Password != a.loginHash || (current.Verified != true && current.Verified != "true") {
		s.mu.Lock()
		delete(s.sessions, c.Value)
		s.mu.Unlock()
		setCookie(w, role, "", -1)
		return nil, unauthorized
	}
	switch role + "/" + action {
	case "owner/workspace":
		return a.Workspace()
	case "owner/advance":
		return nil, a.Advance(p.ID, p.Previous)
	case "owner/save":
		return nil, a.SaveDish(p.ID, p.Name, p.Category, p.Price, p.Eta, p.Veg, p.Available, p.Version)
	case "owner/reply":
		return nil, a.Reply(p.ID, p.Message)
	case "waiter/service":
		return (&Waiter{auth: a}).Service()
	case "waiter/send":
		return nil, (&Waiter{auth: a}).Send(p.Table, p.ID, p.Lines)
	case "waiter/serve":
		return nil, (&Waiter{auth: a}).Serve(p.Table, p.ID)
	case "waiter/cash":
		return nil, (&Waiter{auth: a}).Cash(p.Table, p.IDs)
	case "customer/history", "customer/session":
		return a.history(ctx)
	case "customer/options":
		return optionsFor(ctx, s.db, p)
	case "customer/book":
		return nil, a.book(ctx, p)
	case "customer/cancel":
		return nil, a.cancelBooking(ctx, p)
	case "customer/order":
		address := strings.TrimSpace(p.Address)
		if len([]rune(address)) < 8 || len([]rune(address)) > 300 {
			return nil, errors.New("Enter a complete delivery address.")
		}
		return nil, a.place(0, p.ID, p.Lines, address, p.Total)
	}
	return nil, unauthorized
}
func (s *server) handle(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	fail := func(code int, msg string) {
		w.WriteHeader(code)
		json.NewEncoder(w).Encode(map[string]string{"error": msg})
	}
	w.Header().Set("Cache-Control", "no-store")
	if r.Header.Get("X-Urban") != "1" || r.Header.Get("Content-Type") != "application/json" {
		fail(403, "Invalid request.")
		return
	}
	role, action := r.PathValue("role"), r.PathValue("action")
	var p payload
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 65536))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&p) != nil || decoder.Decode(new(any)) != io.EOF {
		fail(400, "Check the request fields.")
		return
	}
	result, err := s.process(w, r, role, action, p)
	if err != nil {
		code := 400
		switch err {
		case throttled:
			code = 429
			w.Header().Set("Retry-After", "60")
		case unauthorized:
			code = 401
		case conflict:
			code = 409
		case offline:
			code = 503
		}
		log.Printf("api denied status=%d login=%t", code, action == "login")
		fail(code, err.Error())
		return
	}
	switch action {
	case "advance", "save", "reply", "send", "serve", "cash", "order", "book", "cancel":
		log.Printf("api accepted role=%s action=%s", role, action)
		s.signal()
	}
	json.NewEncoder(w).Encode(map[string]any{"data": result})
}
func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	for path, dest := range map[string]string{"/owner.html": "/owner/", "/waiter.html": "/waiter/", "/landing.html": "/", "/menu.html": "/home.html#menu"} {
		mux.Handle("GET "+path, http.RedirectHandler(dest, http.StatusTemporaryRedirect))
	}
	mux.HandleFunc("POST /api/{role}/{action}", s.handle)
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		ctx, stop := context.WithTimeout(r.Context(), 2*time.Second)
		defer stop()
		if s.db.Client().Ping(ctx, nil) != nil {
			http.Error(w, "MongoDB offline", 503)
			return
		}
		io.WriteString(w, "Urban Eats ready")
	})
	for prefix, dir := range map[string]string{"/owner/": "ui", "/waiter/": "waiter", "/": "cmd/guest/ui"} {
		var source fs.FS = assets
		if prefix == "/" {
			source = customerUI
		}
		sub, _ := fs.Sub(source, dir)
		mux.Handle("GET "+prefix, http.StripPrefix(strings.TrimSuffix(prefix, "/"), http.FileServerFS(sub)))
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
		mux.ServeHTTP(w, r)
	})
}
func runAPI() {
	uri := os.Getenv("URBAN_MONGO_URI")
	if uri == "" {
		uri = localURI
	}
	dbName := os.Getenv("URBAN_DATABASE")
	if dbName == "" {
		dbName = "foodies"
	}
	addr := os.Getenv("URBAN_LISTEN")
	if addr == "" {
		addr = "127.0.0.1:8787"
	}
	origin := strings.TrimSuffix(os.Getenv("URBAN_ORIGIN"), "/")
	if origin != "" && !strings.HasPrefix(origin, "https://") {
		log.Fatal("URBAN_ORIGIN requires HTTPS")
	}
	if !strings.HasPrefix(addr, "127.0.0.1:") {
		log.Fatal("Use a loopback address behind an HTTPS proxy.")
	}
	client, err := mongo.Connect(opt.Client().ApplyURI(uri).SetServerSelectionTimeout(4 * time.Second))
	if err != nil {
		log.Fatal("Invalid database configuration")
	}
	defer client.Disconnect(context.Background())
	db := client.Database(dbName)
	ctx, stop := context.WithTimeout(context.Background(), 10*time.Second)
	defer stop()
	if err := setupBookings(ctx, db); err != nil {
		log.Fatal("Check MongoDB connectivity and booking index permissions.")
	}
	handler := newServer(db).routes()
	api := &http.Server{Addr: addr, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		expected := "http://" + r.Host
		if r.Host != addr && r.Host != strings.Replace(addr, "127.0.0.1", "localhost", 1) {
			if origin == "" || "https://"+r.Host != origin {
				http.Error(w, "Unknown host", 403)
				return
			}
			expected = origin
		}
		if from := r.Header.Get("Origin"); from != "" && from != expected {
			http.Error(w, "Unknown origin", 403)
			return
		}
		handler.ServeHTTP(w, r)
	}), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second}
	log.Print("Urban Eats at http://", addr, "/  |  /owner/  |  /waiter/")
	log.Fatal(api.ListenAndServe())
}
