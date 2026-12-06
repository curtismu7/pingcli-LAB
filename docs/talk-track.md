# Talk track

<!-- Generated from server/src/storyData.js by `npm run talk-track`. Do not edit by hand. -->

## Open

This is PingAir Airlines, six weeks before the holiday peak. Priya Nair wants the morning identity check for PingAir Passenger Access scripted, not clicked through the console. Ping CLI is the tool. The modal that opens the page says whether we are in Mock or Real.

## Install, configure, authenticate

Each command shows the steps it needs: install, pingcli init for a worker profile, pingone auth login once. The lab writes the profile for you, privately, and never shows the secret.

## Read the directory

Run List users. The raw JSON streams in, then the easy-read table picks the useful columns: the same JSON the 4 a.m. script parses to find a gate agent account that should have been disabled.

## Follow the hops

Open the hops: browser to lab, lab to pingcli, pingcli to the PingOne token endpoint once, then to the management API. In Mock those last two are simulated and say so.

## Hand it to an agent

Agent skills turn the CLI into something a coding agent can use safely: install one into a throwaway folder and look at what it would get.

## Close

Fourteen allow-listed, read-only commands; no shell, no free-form input, the secret write-only. Switch to Real to run the same thing against your own environment.

## The scenarios

1. **Check the tool** (`version`). The morning identity check runs at 4 a.m., before the first bank of departures, so Priya Nair pins the Ping CLI build first: the version decides which commands and output shapes that script can rely on. *A pinned CLI version is part of the automation contract.*
2. **What can be configured** (`config_list_keys`). Every setting pingcli reads has a key. Four matter for PingAir Passenger Access: the worker app's client id and secret, the environment id and the root domain. The secret never appears in the script's output. *Configuration is data: a profile, not a pile of flags.*
3. **Where am I** (`pingone_envs_list`). With one token, Priya Nair lists the environments the worker can see: PingAir Passenger Access for passengers and crew, and the sandbox where the check-in kiosk team tests. *Authenticate once, then every command reuses the token.*
4. **Who is in the directory** (`pingone_users_list`). Before the peak, Priya Nair checks who can sign in: passenger accounts, PingAir Miles members, gate agents and crew come back as JSON a script can filter for disabled or stale accounts. *pingone api returns the same JSON as the management API, under data._embedded.*
5. **What passengers and crew use** (`pingone_apps_list`). The apps registered for PingAir Airlines: the passenger website, the PingAir mobile app with the boarding pass, the check-in kiosk and the crew scheduling worker. A nightly diff catches an app nobody approved before it reaches a gate. *An inventory you can diff in CI beats a screenshot of the console.*
6. **How people sign in** (`pingone_policies_list`). Sign-on policies decide how a passenger checking in for PGA101 and a gate agent at the podium sign in. Priya Nair reads them before anyone changes them for the peak. *Read policy before you change it.*
7. **Who can change what** (`pingone_roles_list`). The disruption desk needs just enough access to rebook passengers when a flight is cancelled, and no more. The built-in roles are not environment-scoped, so this is the one command whose URI has no environment id. *Least privilege starts with knowing the roles.*
8. **Hand it to an agent** (`agent_skills_list`). Priya Nair hands the 4 a.m. check to a coding agent. Ping CLI ships agent skills, so the agent drives the same allow-listed commands and reports what changed overnight. *The same allow-listed commands work for a person and for an agent.*
