# Productscan-ketenproef

Eén GitHub-run voert de bestaande brontests uit en meet twee browserroutes op synthetische Nederlandse etiketten: Tesseract met een lokaal taalmodel voor vraagselectie, en SmolVLM dat dezelfde beelden direct leest. Op de zestien gedeelde beelden wordt de pixelhash per geval gecontroleerd. De vergelijking telt exact gelezen etiketten en de uitkomsten van dezelfde vaste vraagregels; bij OCR wordt ook de taalmodelkeuze gemeten. Bij een afwijkend of ontbrekend beeld is er geen vergelijking. Het rapport bevat aantallen, herkomst, uitkomsten, blokkades en hashes, geen foto, transcriptie of modelantwoord.

De keten voert de bestaande EAIwork-regels uit op de GitHub-runner, geen EAIwork-productieworker. De run herhaalt de verwerking van hetzelfde meetbewijs om de overdracht te controleren, niet de browserinferentie. De proef levert geen bronreview, mobiel bewijs of productvrijgave op. Ze kan geen code mergen of iets publiceren.
