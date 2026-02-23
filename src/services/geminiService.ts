import { GoogleGenAI, Type } from "@google/genai";

export interface OntologyNode {
  id: string;
  type: string;
  label: string;
  source?: string;
  description?: string;
  date?: string;
  order?: number;
}

export interface OntologyEdge {
  source: string;
  target: string;
  label: string;
  sourceUrl?: string;
}

export interface OntologyData {
  nodes: OntologyNode[];
  edges: OntologyEdge[];
  summary: string;
}

export type PersonHandling = "direct" | "generic" | "exclude";

export async function generateOntology(
  text: string,
  personHandling: PersonHandling
): Promise<OntologyData> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  
  const personInstruction = {
    direct: "Use real names of people found in the text.",
    generic: "Use generic names for people (e.g., 'Person A', 'Official B') to maintain anonymity.",
    exclude: "Completely exclude any individuals or people from the ontology. Focus only on organizations, concepts, and other entities."
  }[personHandling];

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Analyze the following text and extract a semantic ontology.
            
            Instructions:
            1. Identify Classes (main concepts), Individuals (instances like organizations or specific entities), and Properties (relationships between them).
            2. ${personInstruction}
            3. For each node and edge, if a source URL or specific reference is mentioned in the text, include it.
            4. Provide a brief summary of the context.
            5. Return the result in JSON format matching the specified schema.

            Text to analyze:
            ${text}`
          }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: "A brief summary of the analyzed context." },
          nodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: "Unique identifier for the node." },
                type: { type: Type.STRING, description: "The class or category of the entity (e.g., 'Organization', 'Concept', 'Person')." },
                label: { type: Type.STRING, description: "Display label for the node." },
                source: { type: Type.STRING, description: "Optional source reference or URL." }
              },
              required: ["id", "type", "label"]
            }
          },
          edges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                source: { type: Type.STRING, description: "ID of the source node." },
                target: { type: Type.STRING, description: "ID of the target node." },
                label: { type: Type.STRING, description: "The relationship type (e.g., 'memberOf', 'locatedIn')." },
                sourceUrl: { type: Type.STRING, description: "Optional source reference or URL for the relationship." }
              },
              required: ["source", "target", "label"]
            }
          }
        },
        required: ["summary", "nodes", "edges"]
      }
    }
  });

  return JSON.parse(response.text || "{}") as OntologyData;
}
