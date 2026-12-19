// Package bridge connects the webview to one configured Urban Eats API.
// The webview never receives credentials for MongoDB or session tokens.
package bridge

import (
	"bytes"
	"errors"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"
)

type Client struct {
	frame windowState
	base  string
	http  *http.Client
}

func New(role string) *Client {
	origin := strings.TrimRight(os.Getenv("URBAN_API"), "/")
	if origin == "" {
		origin = "http://127.0.0.1:8787"
	}
	u, err := url.Parse(origin)
	if err != nil || u.Host == "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" || (u.Scheme != "https" && !(u.Scheme == "http" && (u.Hostname() == "127.0.0.1" || u.Hostname() == "localhost"))) {
		return &Client{}
	}
	jar, _ := cookiejar.New(nil)
	return &Client{base: origin + "/api/" + role + "/", http: &http.Client{Jar: jar, Timeout: 28 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

var method = regexp.MustCompile("^[a-z]+$")

func (c *Client) Call(action, body string) (string, error) {
	if c.http == nil || !method.MatchString(action) || len(body) > 65536 {
		return "", errors.New("Check URBAN_API and the request.")
	}
	req, err := http.NewRequest("POST", c.base+action, bytes.NewBufferString(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Urban", "1")
	res, err := c.http.Do(req)
	if err != nil {
		return "", errors.New("Cannot reach Urban Eats. Start UrbanEats-API and retry.")
	}
	defer res.Body.Close()
	data, err := io.ReadAll(io.LimitReader(res.Body, 16<<20))
	if err != nil || !strings.HasPrefix(res.Header.Get("Content-Type"), "application/json") {
		return "", errors.New("Unexpected response from Urban Eats.")
	}
	return string(data), nil
}
