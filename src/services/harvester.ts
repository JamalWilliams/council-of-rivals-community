import axios from 'axios';
import { parse, type DefaultTreeAdapterMap } from 'parse5';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabase } from '../config.js';
import { z } from 'zod';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export const LogicBlockSchema = z.object({
  principle: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(4000),
});

export const LogicBlockArraySchema = z.array(LogicBlockSchema);

export interface LogicBlock {
  principle: string;
  content: string;
}

const SCRAPE_TIMEOUT_MS = 15_000;
const SCRAPE_MAX_BYTES = 5 * 1024 * 1024;
const EMBEDDING_DIMENSIONS = 768;

function normalizeEmbedding(values: number[]): number[] {
  if (values.length <= EMBEDDING_DIMENSIONS) return values;
  const sliced = values.slice(0, EMBEDDING_DIMENSIONS);
  const norm = Math.hypot(...sliced);
  return norm > 0 ? sliced.map((v) => v / norm) : sliced;
}

/**
 * WisdomHarvester handles the scraping, distillation, and storage of expert knowledge.
 */
export class WisdomHarvester {
  /**
   * Scrapes raw text from a URL with explicit timeout and size bounds.
   */
  async scrape(url: string): Promise<string> {
    const { data } = await axios.get(url, {
      timeout: SCRAPE_TIMEOUT_MS,
      maxContentLength: SCRAPE_MAX_BYTES,
      maxBodyLength: SCRAPE_MAX_BYTES,
      headers: {
        'User-Agent': 'CouncilOfRivals-Harvester/1.0',
      },
    });
    if (typeof data !== 'string') throw new Error('Expected HTML text');
    const skip = new Set(['head', 'script', 'style', 'nav', 'footer', 'header', 'noscript', 'template']);
    const pending: DefaultTreeAdapterMap['node'][] = [parse(data)];
    const parts: string[] = [];
    while (pending.length) {
      const node = pending.pop()!;
      if ('tagName' in node && skip.has(node.tagName)) continue;
      if ('value' in node) parts.push(node.value);
      if ('childNodes' in node) {
        for (let i = node.childNodes.length - 1; i >= 0; i--) pending.push(node.childNodes[i]!);
      }
    }
    return parts.join('').replace(/\s+/g, ' ').trim();
  }

  /**
   * Distills raw text into validated atomic logic blocks using Gemini.
   */
  async distill(text: string): Promise<LogicBlock[]> {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const prompt = `
      Extract the core principles, mental models, and opinionated stances from the following text.
      Each principle must be an 'Atomic Logic Block': self-contained, high-fidelity, and actionable.
      Ignore fluff, generic advice, or common knowledge. Focus on unique insights and specific "Expert Opinion."

      Format the output strictly as a JSON array of objects:
      [
        { "principle": "Name of Principle", "content": "Detailed logical explanation" }
      ]

      TEXT:
      ${text.substring(0, 10000)}
    `;

    const result = await model.generateContent(prompt);
    const jsonString = result.response.text().replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(jsonString);
    return LogicBlockArraySchema.parse(parsed);
  }

  /**
   * Generates a 768-dimensional embedding for a text string.
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' });
    const result = await model.embedContent({
      content: { role: 'user', parts: [{ text }] },
      outputDimensionality: EMBEDDING_DIMENSIONS,
    } as any);
    return normalizeEmbedding(result.embedding.values);
  }

  /**
   * Generates 768-dimensional embeddings for multiple strings using batchEmbedContents
   * when supported by the SDK model, falling back to concurrent individual calls.
   */
  async generateEmbeddingsBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' });

    if (typeof (model as any).batchEmbedContents === 'function') {
      const response = await (model as any).batchEmbedContents({
        requests: texts.map((text) => ({
          content: { role: 'user', parts: [{ text }] },
          outputDimensionality: EMBEDDING_DIMENSIONS,
        })),
      });
      return response.embeddings.map((e: { values: number[] }) =>
        normalizeEmbedding(e.values)
      );
    }

    return Promise.all(texts.map((text) => this.generateEmbedding(text)));
  }

  /**
   * Runs the full ingestion pipeline using batch embeddings and a bulk DB insert.
   */
  async ingest(
    expertId: string,
    url: string,
    era: string,
    fidelity: number,
    embedRaw: boolean
  ) {
    console.error(`Starting ingestion for ${url}...`);

    const rawText = await this.scrape(url);

    // 1. Archive Raw Content (Right Brain)
    let rawEmbedding: number[] | null = null;
    if (embedRaw) {
      console.error('Generating embedding for raw archive (Deep Memory Mode)...');
      rawEmbedding = await this.generateEmbedding(rawText.substring(0, 5000));
    }

    const { error: rawError } = await supabase.from('raw_archives').insert([
      {
        expert_id: expertId,
        raw_text: rawText,
        embedding: rawEmbedding,
      },
    ]);

    if (rawError) throw rawError;

    // 2. Distill into Logic Blocks (Left Brain)
    console.error('Distilling logic blocks...');
    const blocks = await this.distill(rawText);

    if (blocks.length === 0) {
      return { blocksCount: 0 };
    }

    const embeddings = await this.generateEmbeddingsBatch(
      blocks.map((block) => `${block.principle}: ${block.content}`)
    );

    const rows = blocks.map((block, index) => ({
      expert_id: expertId,
      principle: block.principle,
      content: block.content,
      embedding: embeddings[index],
      era,
      source_ref: url,
      fidelity,
    }));

    const { error: blockError } = await supabase.from('logic_blocks').insert(rows);
    if (blockError) throw blockError;

    return { blocksCount: blocks.length };
  }
}
