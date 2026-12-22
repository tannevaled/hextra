// Package i18ncheck holds the gate that keeps translation files complete.
//
// Every key of i18n/en.yaml must exist in i18n/fr.yaml: a missing key makes
// Hugo fall back to English, which is how the version banner of a French site
// was shown in English. Other languages are reported, not enforced.
package i18ncheck

import (
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"testing"
)

var keyRe = regexp.MustCompile(`(?m)^([A-Za-z0-9_]+):`)

func keys(t *testing.T, path string) map[string]bool {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]bool{}
	for _, m := range keyRe.FindAllSubmatch(b, -1) {
		out[string(m[1])] = true
	}
	return out
}

func missing(en, other map[string]bool) []string {
	var miss []string
	for k := range en {
		if !other[k] {
			miss = append(miss, k)
		}
	}
	sort.Strings(miss)
	return miss
}

func TestEnglishHasKeys(t *testing.T) {
	if n := len(keys(t, "../../i18n/en.yaml")); n < 50 {
		t.Fatalf("en.yaml parsed to only %d keys: the key pattern no longer reads the file", n)
	}
}

func TestFrenchCoversEnglish(t *testing.T) {
	en := keys(t, "../../i18n/en.yaml")
	if miss := missing(en, keys(t, "../../i18n/fr.yaml")); len(miss) > 0 {
		t.Fatalf("i18n/fr.yaml lacks %d key(s) of en.yaml: %v", len(miss), miss)
	}
}

func TestMissingDetectsAbsence(t *testing.T) {
	got := missing(map[string]bool{"a": true, "b": true}, map[string]bool{"a": true})
	if len(got) != 1 || got[0] != "b" {
		t.Fatalf("got %v", got)
	}
}

// TestOtherLanguagesReport logs, without failing, what the others lack.
func TestOtherLanguagesReport(t *testing.T) {
	en := keys(t, "../../i18n/en.yaml")
	files, _ := filepath.Glob("../../i18n/*.yaml")
	for _, f := range files {
		name := filepath.Base(f)
		if name == "en.yaml" || name == "fr.yaml" {
			continue
		}
		miss := missing(en, keys(t, f))
		t.Logf("%s lacks %d key(s): %v", name, len(miss), miss)
	}
}
