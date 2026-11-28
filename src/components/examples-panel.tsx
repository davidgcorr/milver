import { useContext } from 'react';
import { examplesForMode } from '../example-projects';
import { ProjectContext } from '../project/context';
import type { BlockMode } from '../block-modes';
import { ProjectPaletteCard } from './project-palette-card';

export function ExamplesPanel({mode}:{mode:BlockMode}) {
  const {loadExample}=useContext(ProjectContext);
  const examples=examplesForMode(mode.id);
  return <div className="examples-panel">
    <div className="mode-library-heading"><strong>{mode.label} examples</strong><p>Start at 1 and build up. Each example opens a connected, editable project. Use Undo to return to your previous canvas.</p></div>
    {(['math','ml','other'] as const).map(category=>{
      const lessons=examples.filter(example=>example.mode===category);
      return lessons.length>0 && <section className="example-track" key={category} aria-label={`${category} examples`}>
        <h3>{category==='math'?'Math':category==='ml'?'ML / AI':'Other'}</h3>
        {category==='math' && <ol className="example-workflow"><li>Open a simple workflow below.</li><li>Select the source and edit its Properties.</li><li>Follow the wires to compare the result plots.</li><li>Double-click a matrix view to play or rotate it.</li></ol>}
        <div className="project-palette-list">{lessons.map(example=><ProjectPaletteCard key={example.id} project={example.project} description={example.description} goal={example.goal} level={example.level} example open={()=>loadExample(example.id)}/>)}</div>
      </section>;
    })}
  </div>;
}
