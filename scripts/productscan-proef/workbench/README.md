# Productscan-ketenproef

Eén GitHub-run voert de bestaande brontests uit en meet twee browserroutes op synthetische Nederlandse etiketten: Tesseract met een lokaal taalmodel voor vraagselectie, en SmolVLM dat dezelfde beelden direct leest. Op de zestien gedeelde beelden wordt de pixelhash per geval gecontroleerd. De vergelijking telt exact gelezen etiketten en de uitkomsten van dezelfde vaste vraagregels; bij OCR wordt ook de taalmodelkeuze gemeten. Bij een afwijkend of ontbrekend beeld is er geen vergelijking. Het rapport bevat aantallen, herkomst, uitkomsten, blokkades en hashes, geen foto, transcriptie of modelantwoord.

De keten voert de bestaande EAIwork-regels uit op de GitHub-runner, geen EAIwork-productieworker. De run herhaalt de verwerking van hetzelfde meetbewijs om de overdracht te controleren, niet de browserinferentie. De proef levert geen bronreview, mobiel bewijs of productvrijgave op. Ze kan geen code mergen of iets publiceren.

Na een geldige meting krijgt de bestaande EAIwork-planner een beperkt ontvangstbewijs. De eerste worker normaliseert dat bewijs. De tweede haalt de links naar de GitHub-run en precieze websiteversie automatisch uit de opgeslagen uitvoer van de eerste. Een valse revisie, gewijzigde rapporthash, mislukte brontest of ontbrekend beeldpaar stopt de overdracht vóór de workers starten. Na het heropenen van het tijdelijke EAIwork-logboek moet de planner geen werk dubbel uitvoeren.

De overdracht draait echte EAIwork-workers met een tijdelijk logboek op GitHub, niet in de afgeschermde Cloudflare-werkplaats. De links in het ontvangstbewijs zijn herkomstverwijzingen, geen onafhankelijke verificatie van de inhoud.
