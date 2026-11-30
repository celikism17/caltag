import { useCallback, useEffect, useState } from 'react';
import {
  addDoc, collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, type Timestamp,
} from 'firebase/firestore';
import type { CommunityPost } from '../types';
import { Empty, TopBar, toast } from '../components/ui';
import { useStore } from '../lib/store';
import { db } from '../lib/firebase';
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
    if (!db) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'community_posts'), orderBy('created_at', 'desc'), limit(100)));
      setPosts(
        snap.docs
          .filter((d) => !d.data().hidden) // posts hidden by a moderator
          .map((d) => {
            const v = d.data() as { user_id: string; author: string; text: string; created_at?: Timestamp | null };
            return { id: d.id, user_id: v.user_id, author: v.author, text: v.text, created_at: (v.created_at?.toDate() ?? new Date()).toISOString() };
          }),
      );
    } catch {
      toast(tr('cm.loadFail'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (cloud) void load(); }, [load, cloud]);

  if (!db || !cloud) {
    return (
      <>
        <TopBar back title={t('cm.title')} />
        <main className="page no-nav">
          <Empty icon="👥">{t('cm.needCloud')}</Empty>
        </main>
      </>
    );
  }
  const fs = db;

  const post = async () => {
    const body = text.trim();
    if (!body) return;
    try {
      await addDoc(collection(fs, 'community_posts'), {
        user_id: cloud.userId,
        author: (name || cloud.email.split('@')[0]).slice(0, 60),
        text: body.slice(0, 1000),
        hidden: false,
        created_at: serverTimestamp(),
      });
      setText('');
      void load();
    } catch {
      toast(t('cm.postFail'));
    }
  };

  const del = async (id: string) => {
    if (!confirm(t('cm.deleteConfirm'))) return;
    await deleteDoc(doc(fs, 'community_posts', id)).catch(() => undefined);
    void load();
  };

  const report = async (id: string) => {
    try {
      await setDoc(doc(fs, 'community_reports', `${id}_${cloud.userId}`), { post_id: id, reporter_id: cloud.userId, created_at: serverTimestamp() });
      toast(t('cm.reported'));
    } catch {
      toast(t('cm.reportFail'));
    }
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
