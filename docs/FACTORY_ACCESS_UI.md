# Factory Access & Authentication UI Architecture

`frontend/src/FactoryAccess.jsx` and `frontend/src/auth.css` implement the `/studio/` entry authentication gate using warm cream (`#fff8e7`), deep burgundy (`#6e1c1a`), and gold (`#fee7a6`) styling paired with `Gabarito` display typography and `Rethink Sans` body text.

## Motion & Transition Design

The interface reuses the motion curves from `frontend/src/landing.css` (`cubic-bezier(0.2, 0.7, 0.2, 1)` and `cubic-bezier(0.16, 1, 0.3, 1)`):

| Element / Class | Animation / Transition | Purpose |
| :--- | :--- | :--- |
| `.access-shell` | `access-shell-in` (`0.85s`) | Scales from `0.985` to `1` with vertical lift and shadow reveal on mount. |
| `.access-visual-bg` | `access-photo-zoom` (`1.5s`) | Zooms hero factory image from `scale(1.10)` with `blur(2px)` to sharp `scale(1)`. |
| `.access-brand` | `access-slide-down` (`0.85s`) | Slides NexusFlow branding into view with subtle radio icon pulse. |
| `.access-rule` | `access-rule-expand` (`0.9s`) | Expands the gold rule bar from `scaleX(0)` to `scaleX(1)` (`transform-origin: left`). |
| `.access-caption p` | `access-caption-reveal` (`0.9s`) | Lifts hero headline smoothly into place. |
| `.access-mode-indicator` | `translateX(0)` ↔ `translateX(100%)` | Sliding segmented-control pill transitioning between **Sign in** and **Register**. |
| `.access-heading-group` | `access-heading-swap` (`0.4s`) | Remounted via `key={register ? 'register' : 'signin'}` to crossfade headings on mode change. |
| `.access-field-collapsible` | `grid-template-rows: 0fr` → `1fr` | GPU-friendly zero-jitter height expansion for **Confirm password** and password helper note. |
| `.access-submit::before` | `translateY(102%)` → `0` | Liquid-fill sweep effect on pointer hover matching landing page buttons. |

## Security & Session Integration

- **Session Probe**: On mount, `GET /api/auth/session` checks for an active factory session; when authenticated, it mounts `<App />` and connects Socket.IO (`socket.connect()`).
- **Expired Session Recovery**: An Axios response interceptor catches `401` responses, disconnects the socket, and returns the user to the sign-in screen with an explanatory status banner.
- **Validation**: Registration enforces matching confirmation passwords in the browser and a minimum length of 15 characters before issuing `POST /api/auth/register`.
- **Accessibility**: Includes `:focus-visible` outlines (`#ae6e28`), ARIA tab roles (`aria-selected`, `aria-current="page"`), `role="alert"` error banners, and a `@media (prefers-reduced-motion: reduce)` rule disabling non-essential animations.
