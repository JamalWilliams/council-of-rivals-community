import { supabase } from '../config.js';
import { WisdomHarvester } from '../services/harvester.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const harvester = new WisdomHarvester();

async function seed() {
  console.log('🌱 Starting Database Seed...');

  const expertsPath = path.join(__dirname, '../../seeds/experts.json');
  const experts = JSON.parse(fs.readFileSync(expertsPath, 'utf8'));

  for (const expertData of experts) {
    console.log(`Expert: ${expertData.name}...`);

    // 1. Create Expert
    const { data: expert, error: expertError } = await supabase
      .from('experts')
      .upsert(
        {
          name: expertData.name,
          slug: expertData.slug,
          category: expertData.category,
          bio: expertData.bio,
          tags: expertData.tags,
          is_board_default: expertData.is_board_default || false,
        },
        { onConflict: 'slug' }
      )
      .select()
      .single();

    if (expertError) {
      console.error(`Error seeding expert ${expertData.name}:`, expertError);
      continue;
    }

    // 2. Batch embed and bulk upsert logic blocks
    const blocks = expertData.logic_blocks || [];
    if (blocks.length === 0) continue;

    console.log(`  - Batch embedding ${blocks.length} logic blocks...`);
    const embeddings = await harvester.generateEmbeddingsBatch(
      blocks.map((b: any) => `${b.principle}: ${b.content}`)
    );

    const rows = blocks.map((blockData: any, index: number) => ({
      expert_id: expert.id,
      principle: blockData.principle,
      content: blockData.content,
      embedding: embeddings[index],
      era: blockData.era,
      fidelity: blockData.fidelity,
      source_ref: 'Seed Library',
    }));

    const { error: blockError } = await supabase
      .from('logic_blocks')
      .upsert(rows, { onConflict: 'expert_id, principle' });

    if (blockError) {
      console.error(`Error seeding blocks for ${expertData.name}:`, blockError);
    }
  }

  console.log('✅ Seeding Complete!');
}

seed().catch(console.error);
