## My system: LigaTanaw: Round-Robin League Scheduler

**Developer:** Shannaia Keth Dablio (BSIT-3C)

### The problem in my own words
The Bagong Tanaw inter-barangay volleyball league still makes its schedule by hand which means manually on papers every season. Because of this, some teams end up playing twice in one day while others wait weeks for a game, and the standings are computed on paper, which takes time and can have mistakes. My system will generate a fair round-robin schedule automatically and update the standings every time a result is confirmed.

### Roles
| Role | What they can do |
| --- | --- |
| League Admin | Manages teams, fixtures and results (create, view, edit, delete); generates the round-robin schedule; confirms match results; views the standings |
| Team Manager | Views the schedule, results and standings; updates their own team's information and roster; submits a result for their own team's match for the admin to confirm |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| users | id, name, email, password_hash, role, team_id |
| teams | id, name, short_name, division, created_at |
| players | id, team_id, full_name, jersey_no, position |
| fixtures | id, round, match_date, venue, home_team_id, away_team_id, status |
| results | id, fixture_id, home_score, away_score, winner_team_id, status, submitted_by, confirmed_by, played_at |
| history | id, actor_id, actor_name, actor_role, action, page_name, entity_type, entity_id, snapshot, created_at, restored_at, permanently_deleted_at |

### Key feature
The system creates a schedule where every pair of teams meets exactly once and no team has two matches in the same round, then recomputes the standings from the confirmed results. This must be checked in PHP because anyone can change the React code or send their own requests, and only the server can reject a wrong schedule or result.

### Rules
1. Only the League Admin can create, edit or delete teams and fixtures.
2. Only the League Admin can generate the round-robin schedule.
3. Only the League Admin can confirm a result or change a confirmed result.
4. A Team Manager can only edit their own team.
5. A Team Manager can only add, edit or remove players on their own roster.
6. A Team Manager can only submit a result for their own team's match.
7. A result submitted by a Team Manager stays pending until the admin confirms it.
8. A team cannot play against itself.
9. No team plays more than once in the same round.
10. Every pair of teams meets only once.
11. A fixture can have only one result.
12. A score is the number of sets won (best of 5): the winner must have exactly 3 sets, and the other team 0 to 2.
13. A jersey number can be used only once within a team.
14. The standings count only confirmed results (3 points per win).
