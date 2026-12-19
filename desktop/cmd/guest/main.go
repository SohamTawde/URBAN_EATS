package main

import (
	"embed"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"io/fs"
	"log"
	"net/http"
	"urbaneats/desktop/internal/bridge"
)

//go:embed ui
var embedded embed.FS

// Wails injects the native runtime only on directory and index.html requests.
// Select the second document inside the asset handler, after Wails has decided
// to inject IPC. Keep both documents at the same depth for relative assets.
func customerPages(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet && (r.URL.Path == "/" || r.URL.Path == "/index.html") && r.URL.Query().Get("page") == "home" {
			r = r.Clone(r.Context())
			r.URL.Path = "/home.html"
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	site, err := fs.Sub(embedded, "ui")
	if err != nil {
		log.Fatal(err)
	}
	if _, err = fs.Stat(site, "index.html"); err != nil {
		log.Fatal("Run desktop/build-guest.ps1 first")
	}
	binding := bridge.New("customer")
	err = wails.Run(bridge.Window(binding, &options.App{
		Title: "Urban Eats · Sunburst", Width: 1340, Height: 860, MinWidth: 800, MinHeight: 580,
		BackgroundColour: options.NewRGB(255, 245, 166),
		Bind:             []interface{}{binding},
		AssetServer:      &assetserver.Options{Assets: site, Middleware: customerPages},
	}))
	if err != nil {
		log.Fatal(err)
	}
}
