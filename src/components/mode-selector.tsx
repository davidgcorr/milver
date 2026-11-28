import { Check, ChevronDown, Layers } from 'lucide-react';
import { useState } from 'react';
import { blockModes, type BlockMode } from '../block-modes';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';

export function ModeSelector({mode,onChange}:{mode:BlockMode;onChange:(mode:BlockMode)=>void}) {
  const [open,setOpen] = useState(false);
  return <>
    <Button variant="ghost" size="sm" className="mode-selector" aria-label={`Program mode: ${mode.label}`} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><Layers/><span>{mode.label}</span><ChevronDown/></Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="modes-dialog">
      <DialogHeader><DialogTitle>Choose a mode</DialogTitle><DialogDescription>Choose a toolkit for your next experiment. Your canvas and connections stay in place, and blocks from different modes work together.</DialogDescription></DialogHeader>
      <div className="mode-options" role="group" aria-label="Program modes">{blockModes.map(option=><Button key={option.id} variant="outline" className="mode-option" aria-pressed={mode.id===option.id} onClick={()=>{onChange(option);setOpen(false);}}>
        <Layers/><span><strong>{option.label}</strong><small>{option.description}</small></span>{mode.id===option.id && <Check/>}
      </Button>)}</div>
      <p className="field-help">Every block has editable Code and Render functions. Customize a block and save it in My Blocks to build your own toolkit.</p>
    </DialogContent></Dialog>
  </>;
}
