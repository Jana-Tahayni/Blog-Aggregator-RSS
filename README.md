# 🐊 Gator — RSS Feed Aggregator

Gator is a CLI tool that fetches posts from your favorite blogs and news sites and stores them in a local database. Think of it as your personal, terminal-based news reader!

---

## What You'll Need

- **Node.js** v22.15.0 (use `nvm` to manage versions)
- **PostgreSQL** v16+

---

## Setup

### 1. Clone the repo and install dependencies
```bash
git clone https://github.com/your-username/gator.git
cd gator
nvm use
npm install
```

### 2. Set up PostgreSQL
```bash
sudo service postgresql start
sudo -u postgres psql
```
```sql
CREATE DATABASE gator;
ALTER USER postgres PASSWORD 'postgres';
\q
```

### 3. Create the config file

Create a file at `~/.gatorconfig.json`:
```json
{
  "db_url": "postgres://postgres:postgres@localhost:5432/gator?sslmode=disable"
}
```

### 4. Run the migrations
```bash
npm run migrate
```

---

## How to Use It
```bash
npm run start register <name>
npm run start login <name>
npm run start addfeed "Hacker News" https://news.ycombinator.com/rss
npm run start agg 30s
npm run start browse
```
