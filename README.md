# Between Takes

Ein offener musikalischer Experimentierraum: Between Takes soll helfen,
Übematerial in musikalisches Spiel und Improvisation zu übertragen.

Das Projekt befindet sich in der Konzeptphase. Der erste Anwendungsfall
konzentriert sich auf Jazzgitarre; andere Instrumente sind eine mögliche
spätere Erweiterung.

- [Projekt-Canvas](docs/canvas.md)
- [Projektübersicht und Meilensteine](docs/roadmap.md)
- [Erster Prototyp](docs/mvp.md)
- [Entwicklung und Pull Requests](docs/development.md)

Die App enthält unter „Projekt“ eine Übersicht offener Pull Requests und
Issues mit ihren PR-Referenzen. Sie lädt öffentliche Daten direkt von GitHub; für
unangemeldete Anfragen gelten GitHubs API-Limits. Eine PR-Referenz bedeutet
nicht zwingend, dass der PR das Issue löst. Bei einem API-Limit nutzt die
lokal gestartete App für den Datenabruf die bestehende `gh`-Anmeldung.

Im Projekt-Tab können Issues mit Titel und optionaler Markdown-Beschreibung
erstellt und anschließend nach Bestätigung an Copilot übergeben werden. Dafür
muss `gh` installiert und mit ausreichenden Rechten bei GitHub angemeldet sein.
Die Aktion funktioniert nur lokal über `npm run dev` oder `npm run preview`:
Der lokale Vite-Server nutzt die bestehende `gh`-Anmeldung; im Browser wird
kein Token gespeichert. Die Zuweisung garantiert keinen fertigen PR und
merged nichts automatisch. Vor einem erneuten Versuch nach einem Fehler den
Issue-Status auf GitHub prüfen.
Eine frühere Copilot-Zuweisung oder ein referenzierender Copilot-PR wird als
bereits übergeben angezeigt; eine erneute Übergabe ist dann nur auf GitHub möglich.

Unter „Inspiration“ verbindet die App den Stand der Übekarte und der
Dokumentation mit gefundenen Testdateien und offenen GitHub-Issues zu einem
regelbasierten Denkanstoß. Die lokalen Daten entsprechen dem App-Build;
GitHub-Daten werden live geladen. Es wird kein KI-Dienst aufgerufen.

Open Source ist geplant. Die Lizenzen für Code und Inhalte sind noch nicht
gewählt; bis dahin gelten die üblichen urheberrechtlichen Einschränkungen.
