import React, { useState } from 'react';
import {
  Network,
  FileText,
  Settings,
  Download,
  Trash2,
  Plus,
  ChevronRight,
  Info,
  Users,
  UserCheck,
  UserX,
  Share2,
  Copy,
  Check,
  ArrowRight,
  Database,
  Eye,
  ExternalLink,
  Clock,
  Calendar,
  Link as LinkIcon,
  Loader2,
  Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { OntologyData, PersonHandling, OntologyNode } from './services/geminiService';
import OntologyGraph from './components/OntologyGraph';
import TimelineView from './components/TimelineView';

import { jsPDF } from 'jspdf';
import * as htmlToImage from 'html-to-image';

type WorkflowStep = 'setup' | 'notebooklm' | 'conversion' | 'visualize';
type AnalysisPerspective = 'general' | 'economic' | 'social' | 'personal';

interface Source {
  id: string;
  url: string;
  manualTitle: string;
  manualContent: string;
  useManual: boolean;
}

export default function App() {
  const [step, setStep] = useState<WorkflowStep>('setup');
  const [personHandling, setPersonHandling] = useState<PersonHandling>('direct');
  const [perspective, setPerspective] = useState<AnalysisPerspective>('general');
  const [isTimeline, setIsTimeline] = useState(false);
  const [basicInfo, setBasicInfo] = useState('');
  const [analysisWishes, setAnalysisWishes] = useState('');
  const [notebookResponse, setNotebookResponse] = useState('');
  const [jsonInput, setJsonInput] = useState('');
  const [ontologyData, setOntologyData] = useState<OntologyData | null>(null);
  const [selectedNode, setSelectedNode] = useState<OntologyNode | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [sources, setSources] = useState<Source[]>([{ id: Math.random().toString(36).substr(2, 9), url: '', manualTitle: '', manualContent: '', useManual: false }]);
  const [isScraping, setIsScraping] = useState(false);
  const [scrapedResults, setScrapedResults] = useState<{ url: string, title: string, content: string }[]>([]);
  const vizRef = React.useRef<HTMLDivElement>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const perspectiveInstructions = {
    general: "Luo yleisluontoinen ontologia, joka kattaa kaikki keskeiset elementit.",
    economic: "Keskity erityisesti taloudellisiin suhteisiin, rahavirtoihin, omistuksiin ja resursseihin.",
    social: "Keskity yhteiskunnallisiin vaikutuksiin, instituutioihin, valtasuhteisiin ja julkiseen keskusteluun.",
    personal: "Keskity henkilöiden välisiin verkostoihin, luottamussuhteisiin, yhteistyöhön ja epävirallisiin kytköksiin."
  }[perspective];

  const notebookPrompt = `Ohjeet tekoälylle (NotebookLM):

1. Analysoi aineisto ja luo semanttinen ontologia.
   Näkökulma: ${perspectiveInstructions}
${isTimeline ? '   HUOM: Painota analyysissa aikajanaa ja kronologista järjestystä. Aseta aikavälit (esim. 2021-2025) aikajanan alkuun omalla järjestyksellään, ja sen jälkeen tarkemmat tapahtumat (pvm/kk/vuosi) kronologisesti.\n' : ''}${basicInfo ? `\nTaustatiedot aineistosta:\n${basicInfo}\n` : ''}${analysisWishes ? `\nAnalyysin painopisteet ja toiveet:\n${analysisWishes}\n` : ''}${scrapedResults.length > 0 ? `\nLisälähteet: Osa lähdemateriaalista on koottu tiedostoon "verkkolahteet.pdf". Tässä tiedostossa jokainen lähde alkaa otsikolla, joka sisältää sivun nimen ja URL-osoitteen. Käytä näitä URL-osoitteita ja otsikoita ensisijaisina lähdeviitteinä kyseisestä tiedostosta poimitulle tiedolle.\n` : ''}
2. Henkilökäsittely: ${personHandling === 'direct'
      ? 'Käytä henkilönimiä suoraan (esim. "Matti Meikäläinen").'
      : personHandling === 'generic'
        ? 'Käytä yleisnimityksiä henkilöistä (esim. "Valtuutettu A").'
        : 'Jätä henkilöyhteydet kokonaan pois.'
    }
3. Tunnista:
   - Luokat (Classes): pääkäsitteet
   - Yksilöt (Individuals): instanssit, henkilöt tai organisaatiot
   - Ominaisuudet (Properties): suhteet luokkien ja yksilöiden välillä (erityisesti ${perspective}-näkökulmasta)
${isTimeline ? '   - Aikaleimat: Tunnista tapahtumien ajankohdat (pvm/kk/vuosi) tai aikajaksot (esim. 2020-2022).\n' : ''}   - Lähdeviitteet: alkuperäiset tiedostot tai URL-osoitteet (erityisesti "verkkolahteet.pdf" -tiedoston sisältämät URL-linkit)
4. Tuota vastaus selkeässä tekstimuodossa, joka kuvaa solmut ja linkit sanallisesti.
${isTimeline ? '   HUOM: Esitä tapahtumat tiukasti kronologisessa järjestyksessä ja kuvaa muutokset aikahyppäysten välillä.\n' : ''}5. Käytä rakennetta:
   Luokat: ...
   Yksilöt: ...
   Suhteet: ...
   Lähde: ...`;

  const conversionPrompt = `Ohjeet tekoälylle:

1. Saat syötteenä NotebookLM:n vastauksen.
2. Muunna sen sisältö JSON-muotoon: { 
     "summary": "...", 
     "nodes": [{"id": "...", "type": "...", "label": "...", "source": "...", "description": "...", "date": "...", "order": 0}], 
     "edges": [{"source": "...", "target": "...", "label": "...", "sourceUrl": "..."}] 
   }
3. TÄRKEÄÄ: 
   - Analyysin painopiste: ${perspectiveInstructions}
${isTimeline ? '   - AIKAJANA: Varmista kronologinen järjestys. Aseta laajimmat aikavälit ensin ja sitten tarkat päivämäärät. "date"-kenttään alkuperäinen muoto (esim. 1.1.2024) ja "order"-kenttään numerojärjestys.\n   - MUUTOKSET: Jos aikahyppäysten välillä on merkittäviä muutoksia, kirjaa ne "edges"-listaan suhteina solmujen välille.\n' : ''}   - "source"-kentän tulee olla alkuperäinen lähde (tiedoston nimi tai URL), jonka NotebookLM mainitsee. ÄLÄ käytä "NotebookLM" lähteenä.
   - "description"-kenttään tulee kirjoittaa laaja kuvaus solmusta ja erityisesti siitä, miten se liittyy muihin aineiston asioihin ja kytköksiin lähdetiedon perusteella (huomioiden ${perspective}-näkökulma).
4. Varmista, että jokaisella solmulla on uniikki ID.
5. Palauta VAIN puhdas JSON-koodi ilman selityksiä.`;

  const handleSaveTxt = () => {
    const blob = new Blob([notebookResponse], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'notebooklm_vastaus.txt';
    a.click();
  };

  const handleVisualize = () => {
    try {
      // Clean potential markdown code blocks
      const cleanJson = jsonInput.replace(/```json\n?|```/g, '').trim();
      const data = JSON.parse(cleanJson) as OntologyData;
      setOntologyData(data);
      setStep('visualize');
    } catch (e) {
      alert('JSON-muoto on virheellinen. Varmista, että kopioit koko koodin.');
    }
  };

  const handleExportJSON = () => {
    if (!ontologyData) return;
    const blob = new Blob([JSON.stringify(ontologyData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ontologia.json';
    a.click();
  };

  const handleExportHTML = () => {
    if (!ontologyData) return;

    const htmlContent = `
<!DOCTYPE html>
<html lang="fi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ontologiavisualisointi: ${ontologyData.summary.slice(0, 50)}...</title>
    <script src="https://d3js.org/d3.v7.min.js"></script>
    <style>
        body { font-family: sans-serif; margin: 0; background: #f8f9fa; color: #1e293b; }
        #container { width: 100vw; height: 100vh; overflow: ${isTimeline ? 'auto' : 'hidden'}; }
        #graph { width: 100%; height: 100%; }
        #info { 
            position: fixed; top: 20px; right: 20px; width: 300px; 
            background: white; padding: 20px; border-radius: 12px; 
            box-shadow: 0 4px 20px rgba(0,0,0,0.1); display: none;
            max-height: 80vh; overflow-y: auto; z-index: 1000;
        }
        .node { cursor: pointer; stroke: #fff; stroke-width: 2px; }
        .link { stroke: #999; stroke-opacity: 0.6; }
        .link-label { font-size: 9px; fill: #666; text-anchor: middle; pointer-events: none; }
        .label { font-size: 12px; pointer-events: none; font-weight: 500; }
        h3 { margin-top: 0; color: #1e293b; }
        .type-tag { 
            display: inline-block; padding: 2px 8px; border-radius: 4px; 
            font-size: 10px; font-weight: bold; background: #eef2ff; color: #4f46e5;
            margin-bottom: 10px;
        }
        .close-btn { position: absolute; top: 10px; right: 10px; cursor: pointer; border: none; background: none; font-size: 20px; }
        
        /* Timeline Styles */
        .timeline-container { max-width: 800px; margin: 40px auto; padding: 20px; position: relative; }
        .timeline-line { position: absolute; left: 40px; top: 0; bottom: 0; width: 2px; background: #e2e8f0; }
        .timeline-item { position: relative; margin-bottom: 40px; padding-left: 80px; }
        .timeline-dot { 
            position: absolute; left: 20px; top: 0; width: 40px; height: 40px; 
            background: white; border: 4px solid #6366f1; border-radius: 50%; 
            cursor: pointer; z-index: 10;
        }
        .timeline-card { 
            background: white; padding: 20px; border-radius: 12px; 
            border: 1px solid #e2e8f0; box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            cursor: pointer;
        }
        .timeline-change {
            margin: 10px 0 10px 40px; padding: 5px 15px; background: #f5f3ff;
            color: #4f46e5; border-radius: 20px; font-size: 11px; font-weight: bold;
            display: inline-block; border: 1px solid #ddd6fe;
        }
    </style>
</head>
<body>
    <div id="container">
        ${isTimeline ? `
            <div class="timeline-container">
                <div class="timeline-line"></div>
                <div id="timeline-content"></div>
            </div>
        ` : '<div id="graph"></div>'}
    </div>
    
    <div id="info">
        <button class="close-btn" onclick="document.getElementById('info').style.display='none'">&times;</button>
        <h3 id="info-title"></h3>
        <div id="info-type" class="type-tag"></div>
        <p id="info-desc" style="font-size: 14px; color: #475569; line-height: 1.5;"></p>
        <div id="info-source" style="font-size: 12px; color: #6366f1;"></div>
    </div>

    <script>
        const data = ${JSON.stringify(ontologyData)};
        
        function showInfo(d) {
            document.getElementById("info").style.display = "block";
            document.getElementById("info-title").innerText = d.label;
            document.getElementById("info-type").innerText = d.type;
            document.getElementById("info-desc").innerText = d.description || "Ei kuvausta saatavilla.";
            
            const sourceEl = document.getElementById("info-source");
            if (d.source) {
                if (d.source.startsWith('http')) {
                    sourceEl.innerHTML = \`Lähde: <a href="\${d.source}" target="_blank" style="color: #4f46e5; text-decoration: underline;">\${d.source}</a>\`;
                } else {
                    sourceEl.innerText = "Lähde: " + d.source;
                }
            } else {
                sourceEl.innerText = "";
            }
        }

        if (${isTimeline}) {
            const container = document.getElementById('timeline-content');
            const sortedNodes = [...data.nodes].sort((a, b) => (a.order || 0) - (b.order || 0));
            
            sortedNodes.forEach((node, index) => {
                const item = document.createElement('div');
                item.className = 'timeline-item';
                
                const dot = document.createElement('div');
                dot.className = 'timeline-dot';
                dot.onclick = () => showInfo(node);
                
                const card = document.createElement('div');
                card.className = 'timeline-card';
                card.onclick = () => showInfo(node);
                card.innerHTML = \`
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <span style="font-size: 10px; font-weight: bold; color: #6366f1; text-transform: uppercase;">\${node.date || 'Vaihe ' + (index + 1)}</span>
                        <span style="font-size: 9px; color: #94a3b8; text-transform: uppercase;">\${node.type}</span>
                    </div>
                    <h4 style="margin: 0 0 8px 0;">\${node.label}</h4>
                    <p style="margin: 0; font-size: 13px; color: #475569;">\${node.description || ''}</p>
                \`;
                
                item.appendChild(dot);
                item.appendChild(card);
                
                // Add connection label if exists
                const nextNode = sortedNodes[index + 1];
                if (nextNode) {
                    const edge = data.edges.find(e => e.source === node.id && e.target === nextNode.id);
                    if (edge) {
                        const change = document.createElement('div');
                        change.className = 'timeline-change';
                        change.innerText = "→ " + edge.label;
                        item.appendChild(change);
                    }
                }
                
                container.appendChild(item);
            });
        } else {
            const width = window.innerWidth;
            const height = window.innerHeight;

            const svg = d3.select("#graph").append("svg")
                .attr("width", width)
                .attr("height", height)
                .call(d3.zoom().on("zoom", (event) => g.attr("transform", event.transform)));

            const g = svg.append("g");

            // Arrow markers
            svg.append("defs").append("marker")
                .attr("id", "arrowhead")
                .attr("viewBox", "-0 -5 10 10")
                .attr("refX", 25)
                .attr("refY", 0)
                .attr("orient", "auto")
                .attr("markerWidth", 6)
                .attr("markerHeight", 6)
                .attr("xoverflow", "visible")
                .append("svg:path")
                .attr("d", "M 0,-5 L 10 ,0 L 0,5")
                .attr("fill", "#999")
                .style("stroke", "none");

            const simulation = d3.forceSimulation(data.nodes)
                .force("link", d3.forceLink(data.edges).id(d => d.id).distance(150))
                .force("charge", d3.forceManyBody().strength(-400))
                .force("center", d3.forceCenter(width / 2, height / 2))
                .force("x", d3.forceX(width / 2).strength(0.05))
                .force("y", d3.forceY(height / 2).strength(0.05));

            const link = g.append("g").selectAll("line")
                .data(data.edges).enter().append("line")
                .attr("class", "link")
                .attr("marker-end", "url(#arrowhead)");

            const linkLabels = g.append("g").selectAll("text")
                .data(data.edges).enter().append("text")
                .attr("class", "link-label")
                .text(d => d.label);

            const node = g.append("g").selectAll("circle")
                .data(data.nodes).enter().append("circle")
                .attr("class", "node")
                .attr("r", 20)
                .attr("fill", d => d.type === 'Person' ? '#10b981' : d.type === 'Organization' ? '#3b82f6' : '#f59e0b')
                .on("click", (event, d) => showInfo(d));

            const label = g.append("g").selectAll("text")
                .data(data.nodes).enter().append("text")
                .attr("class", "label")
                .attr("text-anchor", "middle")
                .attr("dy", 35)
                .text(d => d.label);

            simulation.on("tick", () => {
                link.attr("x1", d => d.source.x).attr("y1", d => d.source.y)
                    .attr("x2", d => d.target.x).attr("y2", d => d.target.y);
                
                linkLabels
                    .attr("x", d => (d.source.x + d.target.x) / 2)
                    .attr("y", d => (d.source.y + d.target.y) / 2);

                node.attr("cx", d => d.x).attr("cy", d => d.y);
                label.attr("x", d => d.x).attr("y", d => d.y);
            });
        }
    </script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ontologia_visualisointi.html';
    a.click();
  };

  const handleExportPDF = async () => {
    if (!ontologyData) return;
    setIsExporting(true);

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      let y = 20;

      // 1. Report Title
      pdf.setFontSize(20);
      pdf.setFont('helvetica', 'bold');
      const title = isTimeline ? 'Aikajana-raportti' : 'Ontologia-analyysi';
      pdf.text(title, 10, y);
      y += 10;

      // 2. Summary
      pdf.setFontSize(16);
      pdf.text('Analyysin yhteenveto', 10, y);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      y += 8;
      const splitSummary = pdf.splitTextToSize(ontologyData.summary, 180);
      pdf.text(splitSummary, 10, y);
      y += (splitSummary.length * 5) + 10;

      if (isTimeline) {
        // --- TIMELINE REPORT MODE ---
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Aikajana ja tapahtumat', 10, y);
        y += 12;

        const sortedNodes = [...ontologyData.nodes].sort((a, b) => (a.order || 0) - (b.order || 0));

        sortedNodes.forEach((node, index) => {
          if (y > pageHeight - 50) {
            pdf.addPage();
            y = 20;
          }

          // Date and Type Row
          pdf.setFontSize(9);
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(99, 102, 241); // Indigo
          pdf.text(node.date || `Vaihe ${index + 1}`, 10, y);
          pdf.setTextColor(148, 163, 184); // Slate 400
          const typeText = node.type.toUpperCase();
          const typeWidth = pdf.getTextWidth(typeText);
          pdf.text(typeText, pdfWidth - 10 - typeWidth, y);
          y += 6;

          // Event Title
          pdf.setFontSize(13);
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(30, 41, 59); // Slate 800
          const labelLines = pdf.splitTextToSize(node.label, 180);
          pdf.text(labelLines, 10, y);
          y += (labelLines.length * 6);

          // Description
          pdf.setFontSize(10);
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(71, 85, 105); // Slate 600
          const desc = node.description || 'Ei kuvausta.';
          const splitDesc = pdf.splitTextToSize(desc, 180);
          pdf.text(splitDesc, 10, y);
          y += (splitDesc.length * 5) + 4;

          // Source
          if (node.source) {
            pdf.setFontSize(8);
            pdf.setFont('helvetica', 'italic');
            pdf.setTextColor(99, 102, 241); // Indigo
            pdf.text(`Lähde: ${node.source}`, 10, y);
            y += 5;
          }

          // Divider Line
          pdf.setDrawColor(226, 232, 240); // Slate 200
          pdf.line(10, y, pdfWidth - 10, y);
          y += 12;

          pdf.setTextColor(0, 0, 0); // Reset for next items
        });
      } else {
        // --- GRAPH VIEW MODE (Screenshot + List) ---
        if (vizRef.current) {
          const originalStyle = vizRef.current.style.cssText;
          const dataUrl = await htmlToImage.toPng(vizRef.current, {
            backgroundColor: '#ffffff',
            quality: 0.95,
            pixelRatio: 2,
            skipFonts: true,
          });

          const img = new Image();
          await new Promise((resolve) => { img.onload = resolve; img.src = dataUrl; });
          const pdfImgHeight = (img.height * (pdfWidth - 20)) / img.width;

          pdf.addImage(dataUrl, 'PNG', 10, y, pdfWidth - 20, pdfImgHeight);
          y += pdfImgHeight + 15;
        }

        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Solmut ja kuvaukset', 10, y);
        y += 10;

        ontologyData.nodes.forEach((node) => {
          if (y > pageHeight - 40) {
            pdf.addPage();
            y = 20;
          }
          pdf.setFontSize(11);
          pdf.setFont('helvetica', 'bold');
          pdf.text(`${node.label} (${node.type})`, 10, y);
          y += 5;

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9);
          const desc = node.description || 'Ei kuvausta.';
          const splitDesc = pdf.splitTextToSize(desc, 170);
          pdf.text(splitDesc, 15, y);
          y += (splitDesc.length * 4) + 2;

          if (node.source) {
            pdf.setFont('helvetica', 'italic');
            pdf.text(`Lähde: ${node.source}`, 15, y);
            y += 5;
          }
          y += 3;
        });
      }

      pdf.save(`ontologia_${isTimeline ? 'aikajana' : 'analyysi'}.pdf`);
    } catch (error) {
      console.error('PDF Export failed:', error);
      alert('PDF-vienti epäonnistui.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleAddUrl = () => setSources([...sources, { id: Math.random().toString(36).substr(2, 9), url: '', manualTitle: '', manualContent: '', useManual: false }]);
  const handleRemoveUrl = (id: string) => setSources(sources.filter(s => s.id !== id));
  const handleSourceChange = (id: string, field: keyof Source, value: any) => {
    setSources(sources.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleStartAnalysis = async () => {
    const activeUrls = sources.filter(s => !s.useManual && s.url.trim().startsWith('http')).map(s => s.url);
    const manualResults = sources
      .filter(s => s.useManual && (s.manualContent.trim() || s.manualTitle.trim()))
      .map(s => ({
        url: s.url || `Manual Entry (${s.id})`,
        title: s.manualTitle || "Nimetön lähde",
        content: s.manualContent
      }));

    if (activeUrls.length > 0) {
      setIsScraping(true);
      try {
        const response = await fetch('/api/scrape', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls: activeUrls })
        });

        if (!response.ok) {
          const text = await response.text().catch(() => "Response is not text");
          let msg = `Palvelin palautti virheen ${response.status}`;

          try {
            const data = JSON.parse(text);
            if (data.error) msg = `Palvelinvirhe: ${data.error}`;
          } catch (e) {
            msg = `Palvelinvirhe (${response.status}): ${text.slice(0, 200)}${text.length > 200 ? '...' : ''}`;
          }

          if (response.status === 404) {
            throw new Error("Yhteyttä palvelimeen ei saatu (404). Varmista että taustapalvelin (server.ts) on käynnissä.");
          }
          throw new Error(msg);
        }

        const data = await response.json();
        setScrapedResults([...data.results || [], ...manualResults]);
      } catch (error: any) {
        console.error("Scraping failed:", error);
        alert(`Lähteiden haku epäonnistui: ${error.message}`);
        // If scrape failed, still allow proceeding if we have manual entry results
        if (manualResults.length > 0) {
          setScrapedResults(manualResults);
        } else {
          return; // Don't proceed
        }
      } finally {
        setIsScraping(false);
      }
    } else if (manualResults.length > 0) {
      setScrapedResults(manualResults);
    }
    setStep('notebooklm');
  };

  const handleDownloadScrapedPdf = () => {
    if (scrapedResults.length === 0) return;

    const pdf = new jsPDF('p', 'mm', 'a4');
    let y = 20;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    pdf.setFontSize(18);
    pdf.text("Kerätyt verkkolähteet", 10, y);
    y += 15;

    scrapedResults.forEach((res, idx) => {
      if (y > pageHeight - 40) {
        pdf.addPage();
        y = 20;
      }

      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      const titleLines = pdf.splitTextToSize(`${idx + 1}. ${res.title}`, pageWidth - 20);
      pdf.text(titleLines, 10, y);
      y += (titleLines.length * 7);

      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'italic');
      pdf.setTextColor(100, 100, 255);
      pdf.text(res.url, 10, y);
      y += 7;

      pdf.setTextColor(0, 0, 0);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      const contentLines = pdf.splitTextToSize(res.content, pageWidth - 20);

      // Print content line by line with page breaks
      contentLines.forEach((line: string) => {
        if (y > pageHeight - 15) {
          pdf.addPage();
          y = 20;
        }
        pdf.text(line, 10, y);
        y += 5;
      });

      y += 10; // Space between sources
    });

    pdf.save("verkkolahteet.pdf");
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 font-sans selection:bg-indigo-100">
      {/* Header */}
      <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur-md sticky top-0 z-50 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <Network size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight">Semanttinen Ontologian Graafigenerator</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Workflow: NotebookLM + AI Bridge</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {(['setup', 'notebooklm', 'conversion', 'visualize'] as WorkflowStep[]).map((s, idx) => (
              <button
                key={s}
                onClick={() => setStep(s)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${step === s ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
              >
                {idx + 1}. {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="p-6 max-w-6xl mx-auto">
        <AnimatePresence mode="wait">
          {step === 'setup' && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold text-slate-800">Aloita määrittelyllä</h2>
                <p className="text-slate-500">Valitse miten henkilötietoja käsitellään NotebookLM-analyysissä.</p>
              </div>

              <div className="max-w-2xl mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-xl">
                <div className="space-y-6">
                  <div>
                    <label className="text-sm font-bold text-slate-700 mb-2 block">Perustiedot aineistosta</label>
                    <textarea
                      value={basicInfo}
                      onChange={(e) => setBasicInfo(e.target.value)}
                      placeholder="Esim. 'Aineisto käsittelee kunnanvaltuuston päätöksentekoa vuonna 2025...'"
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 min-h-[100px] resize-none"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold text-slate-700 mb-2 block">Toiveet analyysille</label>
                    <textarea
                      value={analysisWishes}
                      onChange={(e) => setAnalysisWishes(e.target.value)}
                      placeholder="Esim. 'Keskity erityisesti organisaatioiden välisiin taloudellisiin suhteisiin...'"
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 min-h-[100px] resize-none"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold text-slate-700 mb-4 block">Esitystapa</label>
                    <div className="flex gap-4">
                      <button
                        onClick={() => setIsTimeline(false)}
                        className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-2xl border-2 transition-all ${!isTimeline
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                          : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'
                          }`}
                      >
                        <Network size={20} />
                        <span className="font-bold">Verkostograafi</span>
                      </button>
                      <button
                        onClick={() => setIsTimeline(true)}
                        className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-2xl border-2 transition-all ${isTimeline
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                          : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'
                          }`}
                      >
                        <Clock size={20} />
                        <span className="font-bold">Aikajana</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-bold text-slate-700 mb-4 block">Analyysin näkökulma</label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {[
                        { id: 'general', label: 'Yleinen', icon: <Network size={16} /> },
                        { id: 'economic', label: 'Taloudellinen', icon: <Database size={16} /> },
                        { id: 'social', label: 'Yhteiskunnallinen', icon: <Users size={16} /> },
                        { id: 'personal', label: 'Henkilösuhteet', icon: <UserCheck size={16} /> }
                      ].map((p) => (
                        <button
                          key={p.id}
                          onClick={() => setPerspective(p.id as AnalysisPerspective)}
                          className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-[10px] font-medium transition-all ${perspective === p.id
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm'
                            : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                            }`}
                        >
                          {p.icon}
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-bold text-slate-700 mb-4 block">Henkilötietojen käsittely</label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <button
                        onClick={() => setPersonHandling('direct')}
                        className={`flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all ${personHandling === 'direct'
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                          : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'
                          }`}
                      >
                        <UserCheck size={32} />
                        <div className="text-center">
                          <div className="font-bold">Suoraan</div>
                          <div className="text-[10px] opacity-70">Oikeat nimet</div>
                        </div>
                      </button>
                      <button
                        onClick={() => setPersonHandling('generic')}
                        className={`flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all ${personHandling === 'generic'
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                          : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'
                          }`}
                      >
                        <Users size={32} />
                        <div className="text-center">
                          <div className="font-bold">Yleisnimet</div>
                          <div className="text-[10px] opacity-70">Esim. "Henkilö A"</div>
                        </div>
                      </button>
                      <button
                        onClick={() => setPersonHandling('exclude')}
                        className={`flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all ${personHandling === 'exclude'
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                          : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'
                          }`}
                      >
                        <UserX size={32} />
                        <div className="text-center">
                          <div className="font-bold">Pois</div>
                          <div className="text-[10px] opacity-70">Ei henkilöitä</div>
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-slate-100 space-y-6">
                    <div>
                      <label className="text-sm font-bold text-slate-700 mb-2 block">Verkkolähteet ja muut aineistot</label>
                      <div className="space-y-4">
                        {sources.map((source) => (
                          <div key={source.id} className="space-y-2 p-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                            <div className="flex gap-2">
                              <div className="relative flex-1">
                                <LinkIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                  type="url"
                                  value={source.url}
                                  onChange={(e) => handleSourceChange(source.id, 'url', e.target.value)}
                                  placeholder="https://... (valinnainen jos syötät tekstin käsin)"
                                  className="w-full pl-9 pr-4 py-2 bg-white border border-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                />
                              </div>
                              <button
                                onClick={() => handleSourceChange(source.id, 'useManual', !source.useManual)}
                                title={source.useManual ? "Vaihda automaattiseen hakuun" : "Syötä teksti käsin"}
                                className={`p-2 rounded-lg transition-all border ${source.useManual ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-400 border-slate-100 hover:border-indigo-200'}`}
                              >
                                {source.useManual ? <FileText size={18} /> : <Globe size={18} />}
                              </button>
                              {sources.length > 1 && (
                                <button
                                  onClick={() => handleRemoveUrl(source.id)}
                                  className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors border border-transparent"
                                >
                                  <Trash2 size={18} />
                                </button>
                              )}
                            </div>

                            {source.useManual && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                className="space-y-2 pt-2"
                              >
                                <input
                                  type="text"
                                  value={source.manualTitle}
                                  onChange={(e) => handleSourceChange(source.id, 'manualTitle', e.target.value)}
                                  placeholder="Lähteen otsikko..."
                                  className="w-full px-3 py-1.5 bg-white border border-slate-100 rounded-lg text-xs"
                                />
                                <textarea
                                  value={source.manualContent}
                                  onChange={(e) => handleSourceChange(source.id, 'manualContent', e.target.value)}
                                  placeholder="Liitä tähän sivun teksti..."
                                  className="w-full p-3 bg-white border border-slate-100 rounded-lg text-xs min-h-[100px] resize-none"
                                />
                              </motion.div>
                            )}
                          </div>
                        ))}
                        <button
                          onClick={handleAddUrl}
                          className="flex items-center gap-2 text-xs font-bold text-indigo-600 hover:text-indigo-700 transition-colors py-2 px-4 bg-indigo-50 rounded-xl"
                        >
                          <Plus size={14} /> Lisää uusi lähde
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-50 p-4 rounded-xl">
                      <div className="flex items-start gap-3">
                        <Info size={20} className="text-indigo-500 mt-0.5" />
                        <div className="text-xs text-slate-600 leading-relaxed">
                          Tämä valinta sisällytetään NotebookLM:lle annettavaan promptiin.
                          Seuraavassa vaiheessa voit ladata verkkolähteet yhtenä PDF-tiedostona NotebookLM:ää varten.
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handleStartAnalysis}
                      disabled={isScraping}
                      className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
                    >
                      {isScraping ? (
                        <>
                          <Loader2 size={20} className="animate-spin" />
                          Noudetaan lähteitä...
                        </>
                      ) : (
                        <>
                          Jatka vaiheeseen 1 <ArrowRight size={20} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'notebooklm' && (
            <motion.div
              key="notebooklm"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <Copy size={18} className="text-indigo-500" />
                      1. Kopioi prompti NotebookLM:lle
                    </h3>
                    <button
                      onClick={() => copyToClipboard(notebookPrompt, 'nb-prompt')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-all"
                    >
                      {copied === 'nb-prompt' ? <Check size={14} /> : <Copy size={14} />}
                      {copied === 'nb-prompt' ? 'Kopioitu!' : 'Kopioi'}
                    </button>
                  </div>
                  <pre className="bg-slate-50 p-4 rounded-xl text-xs font-mono text-slate-600 whitespace-pre-wrap border border-slate-100">
                    {notebookPrompt}
                  </pre>
                  <p className="mt-4 text-[11px] text-slate-500 italic">
                    Syötä tämä prompti NotebookLM:ään sen jälkeen kun olet ladannut sinne lähdemateriaalisi.
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col h-full">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <FileText size={18} className="text-indigo-500" />
                      2. Liitä NotebookLM:n vastaus
                    </h3>
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        {notebookResponse && (
                          <button
                            onClick={handleSaveTxt}
                            className="flex-1 items-center justify-center gap-2 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-200 transition-all flex"
                          >
                            <Download size={14} /> Tallenna .txt
                          </button>
                        )}
                      </div>

                      <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 space-y-3">
                        <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                          <FileText size={18} />
                          Lähdemateriaali
                        </div>
                        <p className="text-[10px] text-indigo-600 leading-relaxed">
                          NotebookLM tarvitsee lähdemateriaalin. Jos lisäsit verkkolähteitä, lataa ne tästä yhtenä PDF-tiedostona ja anna se NotebookLM:lle.
                        </p>
                        <div className="flex gap-2">
                          <button
                            onClick={handleSaveTxt}
                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-white text-indigo-600 rounded-xl text-[10px] font-bold border border-indigo-200 hover:bg-indigo-50 transition-all"
                          >
                            <Download size={14} /> Ohjeet (.txt)
                          </button>
                          {scrapedResults.length > 0 && (
                            <button
                              onClick={handleDownloadScrapedPdf}
                              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-bold hover:bg-indigo-700 transition-all shadow-sm"
                            >
                              <FileText size={14} /> Lähteet (PDF)
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <textarea
                    value={notebookResponse}
                    onChange={(e) => setNotebookResponse(e.target.value)}
                    placeholder="Liitä NotebookLM:n antama vastaus tähän..."
                    className="flex-1 w-full min-h-[300px] p-4 bg-slate-50 rounded-xl text-sm border border-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    disabled={!notebookResponse.trim()}
                    onClick={() => setStep('conversion')}
                    className="mt-6 w-full py-4 bg-indigo-600 disabled:bg-slate-200 text-white rounded-2xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
                  >
                    Jatka vaiheeseen 2 <ArrowRight size={20} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'conversion' && (
            <motion.div
              key="conversion"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <Share2 size={18} className="text-indigo-500" />
                      3. Kopioi prompti toiselle AI:lle
                    </h3>
                    <button
                      onClick={() => copyToClipboard(conversionPrompt + "\n\nNotebookLM vastaus:\n" + notebookResponse, 'conv-prompt')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-all"
                    >
                      {copied === 'conv-prompt' ? <Check size={14} /> : <Copy size={14} />}
                      {copied === 'conv-prompt' ? 'Kopioitu!' : 'Kopioi'}
                    </button>
                  </div>
                  <pre className="bg-slate-50 p-4 rounded-xl text-xs font-mono text-slate-600 whitespace-pre-wrap border border-slate-100">
                    {conversionPrompt}
                  </pre>
                  <div className="mt-4 p-3 bg-indigo-50 rounded-xl text-[11px] text-indigo-700 border border-indigo-100">
                    <strong>Vinkki:</strong> Tämä prompti pyytää tekoälyä muuntamaan NotebookLM:n tekstin tekniseen JSON-muotoon, jota sovellus käyttää graafin piirtämiseen.
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col h-full">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <Database size={18} className="text-indigo-500" />
                      4. Liitä JSON-vastaus
                    </h3>
                  </div>
                  <textarea
                    value={jsonInput}
                    onChange={(e) => setJsonInput(e.target.value)}
                    placeholder='Liitä AI:n antama JSON tähän (esim. { "nodes": [...], "edges": [...] })...'
                    className="flex-1 w-full min-h-[300px] p-4 bg-slate-50 rounded-xl text-xs font-mono border border-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    disabled={!jsonInput.trim()}
                    onClick={handleVisualize}
                    className="mt-6 w-full py-4 bg-indigo-600 disabled:bg-slate-200 text-white rounded-2xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
                  >
                    Luo visualisointi <Eye size={20} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'visualize' && ontologyData && (
            <motion.div
              key="visualize"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setStep('conversion')}
                    className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                  >
                    <ChevronRight size={24} className="rotate-180" />
                  </button>
                  <h2 className="text-2xl font-bold text-slate-800">Visualisointi</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportPDF}
                    disabled={isExporting}
                    className="flex items-center gap-2 px-4 py-2 bg-rose-50 border border-rose-100 text-rose-700 rounded-xl text-sm font-bold hover:bg-rose-100 transition-all shadow-sm disabled:opacity-50"
                  >
                    <FileText size={18} /> {isExporting ? 'Exporting...' : 'Export PDF'}
                  </button>
                  <button
                    onClick={handleExportHTML}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-xl text-sm font-bold hover:bg-indigo-100 transition-all shadow-sm"
                  >
                    <Share2 size={18} /> Export Web
                  </button>
                  <button
                    onClick={handleExportJSON}
                    className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all shadow-sm"
                  >
                    <Download size={18} /> JSON
                  </button>
                  <button
                    onClick={() => setStep('setup')}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
                  >
                    <Plus size={18} /> Uusi analyysi
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[700px]">
                <div
                  ref={vizRef}
                  data-viz-container
                  className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden relative"
                >
                  {isTimeline ? (
                    <TimelineView
                      data={ontologyData}
                      onNodeClick={setSelectedNode}
                    />
                  ) : (
                    <OntologyGraph
                      data={ontologyData}
                      onNodeClick={setSelectedNode}
                    />
                  )}

                  <AnimatePresence>
                    {selectedNode && (
                      <motion.div
                        initial={{ x: 300, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: 300, opacity: 0 }}
                        className="absolute top-4 right-4 bottom-4 w-72 bg-white/95 backdrop-blur shadow-2xl border border-slate-200 rounded-2xl p-6 z-20 flex flex-col"
                      >
                        <div className="flex items-center justify-between mb-6">
                          <h3 className="font-bold text-lg text-slate-800">Tiedot</h3>
                          <button
                            onClick={() => setSelectedNode(null)}
                            className="p-1 hover:bg-slate-100 rounded-full"
                          >
                            <ChevronRight size={20} />
                          </button>
                        </div>

                        <div className="space-y-6 overflow-y-auto pr-2">
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nimi</label>
                            <p className="text-slate-800 font-semibold text-lg">{selectedNode.label}</p>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tyyppi</label>
                            <div className="mt-1">
                              <span className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-bold border border-indigo-100">
                                {selectedNode.type}
                              </span>
                            </div>
                          </div>

                          {selectedNode.description && (
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Kuvaus / Lisätiedot</label>
                              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{selectedNode.description}</p>
                            </div>
                          )}

                          {selectedNode.source && (
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lähde</label>
                              {selectedNode.source.startsWith('http') ? (
                                <a
                                  href={selectedNode.source}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-1 flex items-center gap-2 text-xs text-indigo-600 hover:text-indigo-800 font-medium break-all underline"
                                >
                                  <ExternalLink size={14} />
                                  {selectedNode.source}
                                </a>
                              ) : (
                                <p className="mt-1 text-xs text-slate-600 break-all">{selectedNode.source}</p>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="lg:col-span-4 space-y-6 overflow-y-auto">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                      <FileText size={18} className="text-indigo-500" />
                      Yhteenveto
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed italic">
                      "{ontologyData.summary}"
                    </p>
                  </div>

                  <div className="bg-indigo-900 text-indigo-100 p-6 rounded-3xl shadow-xl">
                    <h3 className="font-bold mb-4 flex items-center gap-2">
                      <Database size={18} className="text-indigo-300" />
                      Tilastot
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/10 p-4 rounded-2xl">
                        <div className="text-2xl font-bold">{ontologyData.nodes.length}</div>
                        <div className="text-[10px] uppercase font-bold opacity-60">Solmua</div>
                      </div>
                      <div className="bg-white/10 p-4 rounded-2xl">
                        <div className="text-2xl font-bold">{ontologyData.edges.length}</div>
                        <div className="text-[10px] uppercase font-bold opacity-60">Yhteyttä</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="mt-12 py-8 border-t border-slate-200 text-center">
        <p className="text-xs text-slate-400 font-medium uppercase tracking-widest">
          Semantic Ontology Graph Generator • 2026
        </p>
      </footer>
    </div>
  );
}
