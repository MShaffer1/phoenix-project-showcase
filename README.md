# The Phoenix Project: Code Showcase

Selected code samples from [The Phoenix Project](https://thephoenixproject4k.com), a website I designed, built, and maintain. The full site is hand-coded in VS Code, versioned on GitHub, and hosted on Cloudflare Pages. This repository holds a curated sample rather than the complete codebase; the live site is the working product.

## What this project is

The Phoenix Project documents my cancer journey and what I have learned through it, and it is also my umbrella business. I built the site to serve readers first: clear navigation by category, readable typography, a consistent brand system, and a community discussion space on every article. I am a Weaver of clinical research, mind-body science, and lived experience; the site reflects that, in both its content and its construction.

## Architecture

- **Front end:** hand-coded HTML, CSS, and vanilla JavaScript. No framework and no build step; pages load fast and I can maintain every line myself.
- **Hosting and deployment:** Cloudflare Pages, deploying automatically from GitHub on every push.
- **Comments system:** Cloudflare Pages Functions with a D1 (SQLite) database and Turnstile bot protection. Readers comment with a name and an optional email that is never displayed; no account is required. Every comment waits in a pending queue until I approve it, which keeps the space safe for a vulnerable audience.
- **Design system:** a single brand theme stylesheet holding the palette, typography, header banner, and responsive rules, so every page shares one visual identity.

## Decisions worth noting

- **Replacing a third-party comments widget:** the site originally used a GitHub-based comments system. When I learned it required readers to hold a GitHub account, I replaced it with the Cloudflare-native system described above: no login for readers, moderation before anything appears, and the data stays under my control, all within free-tier limits.
- **Reusable components without a framework:** the footer, call-to-action blocks, and comments widget are rendered by small JavaScript modules that each page opts into with a placeholder element. One edit updates every page.
- **Cost and privacy discipline:** lean architecture, no unnecessary cloud billing, no reader accounts, and email addresses stored only so I can reply privately.
- **Accessibility and readability:** semantic HTML, descriptive alt text, strong color contrast, and typography chosen for long-form reading.

## The samples in this repository

- `index.html`: homepage structure, metadata, and Open Graph tags.
- `cancerLessons.html`: an article page showing the content template: category navigation, call to action, and the discussion section.
- `brandTheme.css`: the design system: palette, fonts, header banner, buttons, and responsive breakpoints.
- `footer.js`: the reusable footer component and the comments widget front end. The Turnstile site key is replaced with a placeholder in this sample.
- `comments.js`: the serverless backend for comments: request validation, Turnstile verification, rate limiting, spam controls, and database reads and writes with pending moderation.

## Background

I hold a BS in Information Technology and bring more than twenty years of customer service experience across multiple industries, plus four years of formal IT support work. The Phoenix Project is where those threads meet: technical building, clear documentation, and care for the person on the other side of the screen.

## Contact

- Website: [thephoenixproject4k.com](https://thephoenixproject4k.com)
- LinkedIn: [linkedin.com/in/michelleshaffer169](https://www.linkedin.com/in/michelleshaffer169/)
- Email: [info@thephoenixproject4k.com](mailto:info@thephoenixproject4k.com)
