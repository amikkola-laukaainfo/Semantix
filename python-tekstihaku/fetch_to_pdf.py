import sys
import requests
from bs4 import BeautifulSoup
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont

TEMP_FILE = "verkkolahteet.txt"
PDF_FILE = "verkkolahteet.pdf"

headers = {
    "User-Agent": "Mozilla/5.0"
}

def fetch_text(url):
    try:
        r = requests.get(url, headers=headers, timeout=15)
        r.raise_for_status()
        soup = BeautifulSoup(r.text, "html.parser")

        # title
        title = soup.title.string.strip() if soup.title else "Ei otsikkoa"

        # poista linkit kokonaan
        for a in soup.find_all("a"):
            a.decompose()

        # yritä löytää artikkeli
        article = soup.find("article")
        if article:
            text = article.get_text("\n", strip=True)
        else:
            text = soup.get_text("\n", strip=True)

        if not text.strip():
            raise Exception("Tyhja teksti")

        return title, text

    except Exception:
        print(f"\n⚠️ Tekstin haku epaonnistui: {url}")
        print("Kopioi teksti manuaalisesti. Lopeta tyhjaan riviin.\n")

        manual_lines = []
        while True:
            line = input()
            if line.strip() == "":
                break
            manual_lines.append(line)

        manual_text = "\n".join(manual_lines)
        return "MANUAALINEN SYOTTO", manual_text

def append_to_temp(url, title, text):
    with open(TEMP_FILE, "a", encoding="utf-8") as f:
        f.write(url + "\n")
        f.write(title + "\n\n")
        f.write(text + "\n")
        f.write("\n" * 5)

def txt_to_pdf():
    pdfmetrics.registerFont(UnicodeCIDFont("STSong-Light"))
    styles = getSampleStyleSheet()

    story = []

    with open(TEMP_FILE, "r", encoding="utf-8") as f:
        for line in f:
            line = line.rstrip()
            if line:
                story.append(Paragraph(line, styles["Normal"]))
            else:
                story.append(Spacer(1, 12))

    doc = SimpleDocTemplate(PDF_FILE)
    doc.build(story)

def main():
    urls = sys.argv[1:]

    if not urls:
        print("Ei osoitteita.")
        return

    # tyhjennä temp alussa
    open(TEMP_FILE, "w", encoding="utf-8").close()

    for url in urls:
        print(f"\nHaetaan: {url}")
        title, text = fetch_text(url)
        append_to_temp(url, title, text)

    print("\nLuodaan PDF...")
    txt_to_pdf()
    print("PDF valmis:", PDF_FILE)

if __name__ == "__main__":
    main()