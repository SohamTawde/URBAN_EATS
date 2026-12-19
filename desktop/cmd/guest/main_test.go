package main

import (
	"io/fs"
	"net/http/httptest"
	"strings"
	"testing"

	wails "github.com/wailsapp/wails/v2/pkg/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
)

type testRuntime struct{}

func (testRuntime) DesktopIPC() []byte       { return nil }
func (testRuntime) WebsocketIPC() []byte     { return nil }
func (testRuntime) RuntimeDesktopJS() []byte { return nil }

// Use the installed Wails asset server. A plain file server or a browser mock
// won't catch a missing runtime on the second document.
func TestDesktopNavigation(t *testing.T) {
	site, err := fs.Sub(embedded, "ui")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = fs.Stat(site, "index.html"); err != nil {
		t.Skip("Build the guest assets first")
	}
	handler, err := wails.NewAssetServer("", assetserver.Options{Assets: site, Middleware: customerPages}, false, nil, testRuntime{})
	if err != nil {
		t.Fatal(err)
	}
	for _, step := range []struct{ url, page string }{{"/", "landing"}, {"/index.html?page=home", "home"}, {"/index.html", "landing"}, {"/?page=home", "home"}} {
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, httptest.NewRequest("GET", step.url, nil))
		html := w.Body.String()
		if w.Code != 200 {
			t.Fatalf("%s: %d", step.url, w.Code)
		}
		for _, part := range []string{"data-page=\"" + step.page + "\"", "/wails/runtime.js", "/wails/ipc.js", "frame.js", "assets/sunburst/api.js"} {
			if strings.Count(html, part) != 1 {
				t.Errorf("%s: expected one %s", step.url, part)
			}
		}
	}
}
