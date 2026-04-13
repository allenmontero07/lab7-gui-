package main

import (
	"encoding/json"
	"fmt"
	"log/slog"
	"math/rand"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

// ---------------------------------------------------------------------------
// Domain
// ---------------------------------------------------------------------------

type Registration struct {
	ID      int    `json:"id"`
	Name    string `json:"name"`
	Email   string `json:"email"`
	Date    string `json:"date"`
	Tickets int    `json:"tickets"`
	Code    string `json:"code"`
	Created string `json:"created"`
}

// ---------------------------------------------------------------------------
// Application
// ---------------------------------------------------------------------------

type application struct {
	logger *slog.Logger
	mu     sync.Mutex
	regs   []Registration
	nextID int
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

func genCode() string {
	const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b := make([]byte, 6)
	for i := range b {
		b[i] = chars[rand.Intn(len(chars))]
	}
	return string(b[:3]) + "-" + string(b[3:])
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func validateInput(name, email, date string, tickets int, terms bool) []string {
	var errs []string

	if strings.TrimSpace(name) == "" {
		errs = append(errs, "Name is required.")
	}
	if strings.TrimSpace(email) == "" {
		errs = append(errs, "Email is required.")
	}

	// Field 1 — event date must be in the future
	if date == "" {
		errs = append(errs, "Event date is required.")
	} else {
		parsed, err := time.Parse("2006-01-02", date)
		if err != nil {
			errs = append(errs, "Event date is invalid.")
		} else if !parsed.After(time.Now().Truncate(24 * time.Hour)) {
			errs = append(errs, "Event date must be in the future.")
		}
	}

	// Field 2 — tickets 1–5
	if tickets < 1 || tickets > 5 {
		errs = append(errs, "Tickets must be between 1 and 5.")
	}

	// Field 3 — terms must be accepted
	if !terms {
		errs = append(errs, "You must accept the terms.")
	}

	return errs
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

func (app *application) createRegistration(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Name    string `json:"name"`
		Email   string `json:"email"`
		Date    string `json:"date"`
		Tickets int    `json:"tickets"`
		Terms   bool   `json:"terms"`
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"errors": []string{"Invalid request body."}})
		return
	}

	input.Name = strings.TrimSpace(input.Name)
	input.Email = strings.ToLower(strings.TrimSpace(input.Email))

	if errs := validateInput(input.Name, input.Email, input.Date, input.Tickets, input.Terms); len(errs) > 0 {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"errors": errs})
		return
	}

	app.mu.Lock()
	app.nextID++
	reg := Registration{
		ID:      app.nextID,
		Name:    input.Name,
		Email:   input.Email,
		Date:    input.Date,
		Tickets: input.Tickets,
		Code:    genCode(),
		Created: time.Now().UTC().Format(time.RFC3339),
	}
	app.regs = append(app.regs, reg)
	app.mu.Unlock()

	app.logger.Info("registration created", "id", reg.ID, "name", reg.Name, "code", reg.Code)
	writeJSON(w, http.StatusCreated, reg)
}

func (app *application) listRegistrations(w http.ResponseWriter, r *http.Request) {
	app.mu.Lock()
	out := make([]Registration, len(app.regs))
	copy(out, app.regs)
	app.mu.Unlock()

	writeJSON(w, http.StatusOK, out)
}

func (app *application) deleteRegistration(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	app.mu.Lock()
	defer app.mu.Unlock()

	for i, reg := range app.regs {
		if fmt.Sprintf("%d", reg.ID) == id {
			app.regs = append(app.regs[:i], app.regs[i+1:]...)
			app.logger.Info("registration deleted", "id", id)
			w.WriteHeader(http.StatusNoContent)
			return
		}
	}

	http.Error(w, "not found", http.StatusNotFound)
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
func main() {
	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	app := &application{
		logger: logger,
		regs:   []Registration{},
		nextID: 0,
	}

	mux := http.NewServeMux()

	// 1. Define API routes FIRST
	// IMPORTANT: Note the space between the Method and the Path
	mux.HandleFunc("GET /api/registrations", app.listRegistrations)
	mux.HandleFunc("POST /api/registrations", app.createRegistration)
	mux.HandleFunc("DELETE /api/registrations/{id}", app.deleteRegistration)

	// 2. Define Static File serving LAST
	// This acts as a "catch-all". Anything not matching /api/ will try to find a file.
	fs := http.FileServer(http.Dir("./static"))
	mux.Handle("/", fs)

	logger.Info("starting web server on :8081")
	if err := http.ListenAndServe(":8081", mux); err != nil {
		logger.Error("server error", "error", err)
	}
}
