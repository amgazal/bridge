import { useState } from 'react';
import { Button } from './Button';

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    setTimeout(() => setStatus('idle'), 4000);
  };

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => void copy()}>
        {status === 'copied' ? 'Copied' : label}
      </Button>
      <span role="status" className={status === 'failed' ? 'small' : 'visually-hidden'}>
        {status === 'copied' ? 'Copied to your clipboard.' : ''}
        {status === 'failed' ? 'Your browser blocked copying. Select the text and copy it yourself.' : ''}
      </span>
    </>
  );
}
