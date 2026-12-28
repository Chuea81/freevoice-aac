import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalA11y } from '../hooks/useModalA11y';
import { useTouchDelay } from '../hooks/useTouchDelay';
import { phoneTools, scripts } from '../data/conversation';
import { BoardIcon } from './BoardIcon';
import { ConversationIcon } from './ConversationIcon';

export function Action({ children, onPress, label, style = '', disabled, keepFocus, id }: {
  children: ReactNode; onPress: () => void; label?: string; style?: string; disabled?: boolean; id?: string;
  keepFocus?: boolean;
}) {
  const props = useTouchDelay(disabled ? undefined : onPress);
  return <button type="button" className={style} aria-label={label} id={id}
    aria-disabled={keepFocus ? disabled : undefined} disabled={disabled && !keepFocus} {...props}>{children}</button>;
}

export function Copy({ text, name, label }: { text: string; name?: string; label?: string }) {
  const { t } = useTranslation();
  const [result, setResult] = useState<{ text: string; success: boolean }>();
  const fallback = useRef<HTMLTextAreaElement>(null);
  const active = result?.text === text ? result : undefined;
  useEffect(() => {
    if (!active) return;
    if (!active.success) {
      fallback.current?.focus();
      fallback.current?.select();
      return;
    }
    const timer = setTimeout(() => setResult(undefined), 2200);
    return () => clearTimeout(timer);
  }, [active]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult({ text, success: true });
    } catch { setResult({ text, success: false }); }
  }
  return <>
    <Action onPress={copy} disabled={!text} label={label ?? name ?? t('conversation.copy')}>
      <ConversationIcon name="copy" />
      <span role="status">{active?.success ? t('conversation.copied') : name ?? t('conversation.copy')}</span>
    </Action>
    {active && !active.success && <label className="manual-copy">{t('conversation.manual')}
      <textarea dir="auto" readOnly ref={fallback} value={text} onFocus={e => e.currentTarget.select()} />
    </label>}
  </>;
}

export function ConversationDialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  const ref = useModalA11y(true, close);
  return <div className="talk-shade">
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="talk-dialog-title" tabIndex={-1} className="talk-dialog">
      <div className="talk-dialog-head">
        <h2 id="talk-dialog-title" data-modal-start tabIndex={-1}>{title}</h2>
        <Action onPress={close} label={t('conversation.close')}><BoardIcon name="close" /></Action>
      </div>
      <div className="talk-dialog-body">{children}</div>
    </div>
  </div>;
}

export function Calls({ message, close }: { message: string; close: () => void }) {
  const { t, i18n } = useTranslation();
  const index = i18n.language.startsWith('es') ? 1 : 0;
  return <ConversationDialog title={t('conversation.calls')} close={close}>
    <p className="call-warning">{t('conversation.warning')}</p>
    <h3>{t('conversation.scripts')}</h3>
    <p>{t('conversation.how')}</p>
    {message && <Copy text={message} name={t('conversation.copyDraft')} />}
    {scripts.map(pair => <div className="talk-script" key={pair[0]}>
      <span lang={index ? 'es' : 'en'}>{pair[index]}</span>
      <Copy text={pair[index]} label={t('conversation.copy') + ' · ' + pair[index]} />
    </div>)}
    <h3>{t('conversation.tools')}</h3>
    <p>{t('conversation.support')}</p>
    {phoneTools.map(link => <a key={link[2]} href={link[2]} target="_blank" rel="noopener noreferrer">
      {link[index]}<ConversationIcon name="external" />
    </a>)}
  </ConversationDialog>;
}
