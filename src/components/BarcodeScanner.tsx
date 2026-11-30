import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { t } from '../i18n';

/** Kamera ile barkod okuma (EAN-13, EAN-8, UPC-A/E, Code128 ...) */
export function BarcodeScanner({ onDetected }: { onDetected: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const doneRef = useRef(false);

  useEffect(() => {
    let controls: IScannerControls | null = null;
    let cancelled = false;
    const reader = new BrowserMultiFormatReader();
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t('scan.noCamera'));
      return;
    }
    reader
      .decodeFromConstraints({ video: { facingMode: 'environment' } }, videoRef.current!, (result) => {
        if (result && !doneRef.current) {
          doneRef.current = true;
          navigator.vibrate?.(80);
          onDetected(result.getText());
        }
      })
      .then((c) => {
        if (cancelled) c.stop();
        else controls = c;
      })
      .catch(() => setError(t('scan.denied')));
    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [onDetected]);

  return (
    <div className="scanner">
      {error ? <div className="banner warn">{error}</div> : <video ref={videoRef} muted playsInline />}
      <p className="small muted center">{t('scan.hint')}</p>
      <form
        className="input-group mt"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) onDetected(manual.trim());
        }}
      >
        <input className="input" inputMode="numeric" placeholder={t('scan.manualPh')} value={manual} onChange={(e) => setManual(e.target.value)} aria-label={t('scan.aria')} />
        <button className="btn" type="submit">{t('common.search')}</button>
      </form>
    </div>
  );
}
