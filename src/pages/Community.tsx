import { useCallback, useEffect, useState } from 'react';
import type { CommunityPost } from '../types';
import { Empty, TopBar, toast } from '../components/ui';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { useT } from '../lib/hooks';
import { fmtDate } from '../lib/format';
import { t as tr } from '../i18n';

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return tr('cm.justNow');
  if (s < 3600) return tr('cm.minAgo', { n: Math.floor(s / 60) });
  if (s < 86400) return tr('cm.hAgo', { n: Math.floor(s / 3600) });
  return fmtDate(new Date(iso));
}

export default function Community() {
  const t = useT();
  const cloud = useStore((s) => s.cloud);
  const name = useStore((s) => s.profile.name);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase.from('community_posts').select('id,user_id,author,text,created_at').order('created_at', { ascending: false }).limit(100);
    setLoading(false);
    if (error) toast(tr('cm.loadFail'));
    else setPosts((data ?? []) as CommunityPost[]);
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (!supabase || !cloud) {
    return (
      <>
        <TopBar back title={t('cm.title')} />
        <main className="page no-nav">
          <Empty icon="👥">{t('cm.needCloud')}</Empty>
        </main>
      </>
    );
  }

  const post = async () => {
    const body = text.trim();
    if (!body) return;
    const { error } = await supabase!.from('community_posts').insert({ user_id: cloud.userId, author: name || cloud.email.split('@')[0], text: body.slice(0, 1000) });
    if (error) { toast(t('cm.postFail')); return; }
    setText('');
    void load();
  };

  const del = async (id: string) => {
    if (!confirm(t('cm.deleteConfirm'))) return;
    await supabase!.from('community_posts').delete().eq('id', id);
    void load();
  };

  const report = async (id: string) => {
    const { error } = await supabase!.from('community_reports').insert({ post_id: id, reporter_id: cloud.userId });
    toast(error ? t('cm.reportFail') : t('cm.reported'));
  };

  return (
    <>
      <TopBar back title={t('cm.title')} right={<button className="icon-btn" aria-label={t('common.refresh')} onClick={() => void load()}>↻</button>} />
      <main className="page no-nav">
        <div className="card">
          <textarea className="input" rows={3} maxLength={1000} placeholder={t('cm.ph')} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="row between mt"><span className="small muted">{text.length}/1000</span><button className="btn small" disabled={!text.trim()} onClick={() => void post()}>{t('cm.share')}</button></div>
        </div>
        <div className="card flush">
          {loading && posts.length === 0 ? <p className="muted center">{t('common.loading')}</p> : posts.length === 0 ? <Empty icon="💬">{t('cm.empty')}</Empty> : posts.map((p) => (
            <div key={p.id} className="post">
              <div className="row">
                <div className="avatar">{p.author.slice(0, 1).toLocaleUpperCase()}</div>
                <div style={{ flex: 1 }}><b>{p.author}</b><div className="small muted">{timeAgo(p.created_at)}</div></div>
                {p.user_id === cloud.userId
                  ? <button className="icon-btn" aria-label={t('common.delete')} onClick={() => void del(p.id)}>🗑️</button>
                  : <button className="icon-btn" aria-label={t('cm.report')} onClick={() => void report(p.id)}>⚑</button>}
              </div>
              <p style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{p.text}</p>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
