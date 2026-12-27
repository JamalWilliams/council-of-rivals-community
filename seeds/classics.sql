-- Original readings and present-day questions. See docs/classics.md for editions.
-- Insert each profile and its principles together. Never modify an existing slug.
with new_profiles as (
  insert into cor.experts (name, slug, category, bio, tags)
  values
    ('Marcus Aurelius', 'marcus-aurelius', 'Connector',
     'A reading of Meditations focused on judgment, duty and the common good.',
     array['Stoicism', 'First Principles']),
    ('Sun Tzu', 'sun-tzu', 'Strategist',
     'A reading of The Art of War focused on preparation, timing and resource limits.',
     array['Strategy', 'Systems Thinking']),
    ('Niccolò Machiavelli', 'niccolo-machiavelli', 'Pruner',
     'A reading of The Prince focused on reform, political incentives and candid advice.',
     array['Institutions', 'Systems Thinking'])
  on conflict (slug) do nothing
  returning id, slug
), readings(slug, era, principle, content, source_ref) as (
  values
    ('marcus-aurelius', 'Roman Empire', 'Look past applause',
     'Praise can reward a performance even when the work fails its purpose. What result would still matter if nobody saw the announcement?',
     'Meditations · Casaubon · VI.XV · https://www.gutenberg.org/ebooks/2680'),
    ('marcus-aurelius', 'Roman Empire', 'Count the shared cost',
     'An individual depends on the community that makes a gain possible. Whose time or trust would this plan consume to make one team look more efficient?',
     'Meditations · Casaubon · VI.XLIX · https://www.gutenberg.org/ebooks/2680'),
    ('marcus-aurelius', 'Roman Empire', 'Check the promise and the act',
     'Honesty in speech and responsibility in action require separate judgments. Which claim can we substantiate today, and would fulfilling it still be right?',
     'Meditations · Casaubon · XII.XIII · https://www.gutenberg.org/ebooks/2680'),

    ('sun-tzu', 'Ancient China', 'Compare before committing',
     'Preparation gives a commander a chance to discover a disadvantage while plans can still change. Which estimate, if wrong, would reverse our choice?',
     'The Art of War · Giles · I.26 · https://www.gutenberg.org/ebooks/132'),
    ('sun-tzu', 'Ancient China', 'Price the delay',
     'A prolonged campaign drains the resources of the side conducting it. If this trial takes twice as long, which other commitment will run short first?',
     'The Art of War · Giles · II.6 · https://www.gutenberg.org/ebooks/132'),
    ('sun-tzu', 'Ancient China', 'Choose when to engage',
     'A commander exercises judgment by declining some contests. What observable condition would justify waiting, and what change would make us proceed?',
     'The Art of War · Giles · III.17(1) · https://www.gutenberg.org/ebooks/132'),

    ('niccolo-machiavelli', 'Renaissance Italy', 'Map the resistance',
     'People who benefit from an existing arrangement can organize quickly. Prospective beneficiaries may hesitate until the alternative works. Who would commit to a small trial before there is proof?',
     'The Prince · Marriott · VI · https://www.gutenberg.org/ebooks/1232'),
    ('niccolo-machiavelli', 'Renaissance Italy', 'Make candor worthwhile',
     'A ruler who wants useful advice must deliberately seek it and show that frank answers are welcome. Who has reason to soften bad news, and how will we respond when they bring it?',
     'The Prince · Marriott · XXIII · https://www.gutenberg.org/ebooks/1232'),
    ('niccolo-machiavelli', 'Renaissance Italy', 'Prepare in calm conditions',
     'Fortune can overwhelm a decision maker, yet earlier preparation can limit the damage. Which safeguard would be easy to put in place today and difficult to improvise during a failure?',
     'The Prince · Marriott · XXV · https://www.gutenberg.org/ebooks/1232')
)
insert into cor.logic_blocks (expert_id, era, principle, content, source_ref)
select p.id, r.era, r.principle, r.content, r.source_ref
from new_profiles p join readings r using (slug);
