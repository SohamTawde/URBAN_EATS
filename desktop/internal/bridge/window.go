package bridge

import (
	"context"
	"os"
	"path/filepath"
	"sync/atomic"

	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

type windowState struct {
	ready   atomic.Bool
	closing atomic.Bool
}

func (c *Client) FrameReady()  { c.frame.ready.Store(true) }
func (c *Client) ApproveExit() { c.frame.closing.Store(true) }
func Window(c *Client, app *options.App) *options.App {
	app.Frameless = true
	// Keep each WebView2 profile on local storage, separate from roaming data.
	if root, err := os.UserCacheDir(); err == nil {
		dir := filepath.Join(root, "UrbanEats", filepath.Base(os.Args[0]), "WebView2")
		if err = os.MkdirAll(dir, 0700); err == nil {
			app.Windows = &windows.Options{WebviewUserDataPath: dir}
		}
	}
	app.OnBeforeClose = func(ctx context.Context) bool {
		if !c.frame.ready.Load() || c.frame.closing.Load() {
			return false
		}
		runtime.EventsEmit(ctx, "urban:exit")
		return true
	}
	return app
}
