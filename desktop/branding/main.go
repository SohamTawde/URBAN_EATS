// Command branding builds the icon group WebView2 loads from each Windows app.
package main

import (
	"github.com/tc-hib/winres"
	"image/png"
	"log"
	"os"
)

func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}
func main() {
	if len(os.Args) != 2 {
		log.Fatal("expected icon path without extension")
	}
	base := os.Args[1]
	src, err := os.Open(base + ".png")
	check(err)
	img, err := png.Decode(src)
	check(err)
	check(src.Close())
	icon, err := winres.NewIconFromResizedImage(img, []int{16, 20, 24, 32, 40, 48, 64, 128, 256})
	check(err)
	ico, err := os.Create(base + ".ico")
	check(err)
	check(icon.SaveICO(ico))
	check(ico.Close())
	var rs winres.ResourceSet
	check(rs.SetIcon(winres.ID(3), icon))
	obj, err := os.Create(base + ".syso")
	check(err)
	check(rs.WriteObject(obj, winres.ArchAMD64))
	check(obj.Close())
}
