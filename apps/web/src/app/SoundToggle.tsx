import { useState } from 'react';
import { readSoundOn, writeSoundOn } from './sound';

/** Settings: the time-up click, off by default. */
export function SoundToggle() {
  const [on, setOn] = useState(readSoundOn);
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          writeSoundOn(e.target.checked);
          setOn(e.target.checked);
        }}
      />
      Click at time up
    </label>
  );
}
