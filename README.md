# LoadLens

LoadLens is a quoting desk for small, independent moving companies. Customers send room photos, short videos, and chat messages. The desk turns them into an itemized inventory, cubic feet and weight, a crew and truck plan, and a quote a person approves before it is sent. The customer can book, and a deposit can be recorded, in the same thread.

This repository is a static demo. The draft is a fixed set of rules in the browser, so the same thread always produces the same inventory. There is no server, no account, and no API key. The sample company is Northline Moving, six trucks in Portland. Every customer in the desk is invented.

## Pain point

A company with a handful of trucks sells the job in a chat thread. The photos of the apartment are on someone’s phone. The cube sheet is a spreadsheet the new person is afraid to touch. The quote that goes out is often a single number, and the stairs, the long carry, or the piano was never written down. An unanswered quote sits in the thread until someone remembers it. The owner is still the person who has to decide whether that number can be sent.

## Target users

Owners and office staff at independent moving companies with about 2 to 20 trucks. That is the person who answers the text, and the owner who has to approve the price before a customer sees it.

## Why it's fundable now

Small companies already sell in chat. The tools around that job are what developers are cloning and what investors are funding. The figures below are taken from the linked pages, checked on 16 December 2026.

GitHub’s weekly trending list that day included two chat products close to this workflow:

- [LangBot](https://github.com/langbot-app/LangBot) is described as “AI agents that work in your chats,” and the project lists WhatsApp among its channels. The weekly trending page showed 5,036 stars gained that week.
- [wacrm](https://github.com/ArnasDon/wacrm) is a self-hostable WhatsApp CRM template with a shared inbox, contacts, sales pipelines, broadcasts, and automations. The same page showed 923 stars gained that week.

Source for both star counts: [GitHub Trending, this week](https://github.com/trending?since=weekly), as it stood on 16 December 2026. The list moves.

Recent rounds for AI that works in WhatsApp or other chats for small businesses:

- In November 2026, Paris-based well raised €3.6 million pre-seed, led by Speedinvest, for a WhatsApp AI assistant for founders and small-business owners. [Dealroom, 12 November 2026](https://dealroom.co/news/172134-france-s-well-raises-3-6m-for-a-whatsapp-ai-assistant-for-small-business/).
- Wassist raised $1.1 million pre-seed, led by Playfair, announced 8 June 2026, so a business can put an AI agent on WhatsApp without an engineering project. [Wassist](https://wassist.app/news/wassist-raises-1-1m-pre-seed/).
- Dapta raised a $6 million seed, announced 13 October 2026 and led by Chingona Ventures, to put AI sales agents in small businesses, including replies on WhatsApp. [The Investor Society](https://www.theinvestorsociety.com/dapta-colombian-founded-startup-raises-us-6m-to-put-ai-sales-agents-in-small-businesses/).

LoadLens is that chat job narrowed to a moving quote: an inventory, cubic feet, a truck, hours, and an approval before anything is sent.

## How to run

There is no build step.

- Open `index.html` in a browser. A `file://` address works. The desk is `app/index.html`.
- Or use GitHub Pages: https://shelly6243346.github.io/loadlens/

The waitlist and the desk stay in this browser’s local storage. **Reset sample data**, in the desk sidebar or in Settings, restores the original company. It leaves the waitlist on the marketing page alone.

## Next steps

- Connect a real WhatsApp Business inbox, and keep one office queue.
- Replace the written rules with a photo model that shows its work, and keep the approval step in front of anything a customer can see.
- Take a real deposit in the thread.
- Add logins so more than one office user can share the queue.
- Export the approved quote as a file the customer can keep.

## Screenshot

The sample inbox. Maya Chen’s room photos are in the thread, and the desk has drafted cubic feet, weight, crew, truck, hours, and an hourly figure that has not been sent.

![LoadLens quoting desk, with Maya Chen’s photos and a draft inventory](docs/screenshot.png)
