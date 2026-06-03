import { useState, useEffect } from 'react';
import { useDB } from '../../core/hooks';
import { useT } from '../../core/i18n';
import { analyzeJSON } from '../../core/claude';
import Button from '../../design/Button';
import Modal from '../../design/Modal';

const LS_TEMPLATES_KEY = 'block_templates';

function loadTemplates() {
  try { return JSON.parse(localStorage.getItem(LS_TEMPLATES_KEY) || '[]'); } catch { return []; }
}

function saveTemplates(templates) {
  localStorage.setItem(LS_TEMPLATES_KEY, JSON.stringify(templates));
}

export default function BlockCreator({ typeConfig, onSave, onClose, editBlock }) {
  const { t } = useT();
  const PRIORITIES = [
    { value: 'high', emoji: '🔴', label: t('blocks.urgent') },
    { value: 'medium', emoji: '🟡', label: t('blocks.important') },
    { value: 'low', emoji: '⚪', label: t('blocks.niceToHave') },
  ];
  const [title, setTitle] = useState(editBlock?.title || '');
  const [priority, setPriority] = useState(editBlock?.priority || 'medium');
  const [estimatedMin, setEstimatedMin] = useState(editBlock?.estimated_min || typeConfig.blockSize.default);
  const [subtasks, setSubtasks] = useState(editBlock?.subtasks || []);
  const [newSubtask, setNewSubtask] = useState('');
  const [goodEnough, setGoodEnough] = useState(editBlock?.good_enough || []);
  const [newGoodEnough, setNewGoodEnough] = useState('');
  const [intention, setIntention] = useState(editBlock?.intention || '');
  const { items: allProjects } = useDB('pgs_projects');
  const projects = allProjects.filter(p => p.gate !== 'killed');
  const [projectId, setProjectId] = useState(editBlock?.project_id || null);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [decomposing, setDecomposing] = useState(false);

  useEffect(() => { setTemplates(loadTemplates()); }, []);

  const handleApplyTemplate = (tpl) => {
    setTitle(tpl.title);
    setPriority(tpl.priority || 'medium');
    setEstimatedMin(tpl.estimatedMin || typeConfig.blockSize.default);
    setSubtasks((tpl.subtasks || []).map(s => ({ ...s, done: false })));
    setProjectId(tpl.projectId || null);
    setGoodEnough(tpl.goodEnough || []);
    setIntention(tpl.intention || '');
  };

  const handleSaveAsTemplate = () => {
    if (!title.trim()) return;
    const tpl = { id: Date.now(), title: title.trim(), priority, estimatedMin, subtasks, projectId, goodEnough, intention };
    const updated = [...templates, tpl];
    saveTemplates(updated);
    setTemplates(updated);
  };

  const handleDeleteTemplate = (id) => {
    const updated = templates.filter(t => t.id !== id);
    saveTemplates(updated);
    setTemplates(updated);
  };

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks([...subtasks, { title: newSubtask.trim(), done: false }]);
    setNewSubtask('');
  };

  const handleAddGoodEnough = () => {
    if (!newGoodEnough.trim()) return;
    setGoodEnough([...goodEnough, { title: newGoodEnough.trim(), done: false }]);
    setNewGoodEnough('');
  };

  const handleRemoveGoodEnough = (idx) => {
    setGoodEnough(goodEnough.filter((_, i) => i !== idx));
  };

  // AI Decomposition
  const handleDecompose = async () => {
    if (!title.trim() || decomposing) return;
    setDecomposing(true);
    try {
      const result = await analyzeJSON({
        system: `Du bist ein ADHS-Coach (Typ: ${typeConfig.coachTone === 'warm_activating' ? 'ADHD-I — unaufmerksam. Betone Aktivierungshilfen, niedrige Einstiegshuerde, "Fang einfach an mit..."' : typeConfig.coachTone === 'direct_braking' ? 'ADHD-HI — hyperaktiv/impulsiv. Klare Struktur, Zeitboxen betonen, Impulskontrolle einbauen.' : 'ADHD-C — kombiniert. Aktivierung UND Struktur balancieren.'}). Zerlege die Aufgabe in 3-7 kleine, konkrete Subtasks. Jeder Subtask sollte in 5-15 Minuten machbar sein. Schlage auch 2-3 "Good Enough"-Kriterien vor (wann ist die Aufgabe gut genug fertig?). Antworte als JSON: { "subtasks": [{"title": "..."}], "good_enough": [{"title": "..."}], "estimated_min": number }`,
        userMessage: `Aufgabe: "${title.trim()}"${projectId ? ` (Projekt)` : ''}. Aktuelle geschaetzte Dauer: ${estimatedMin} Min.`,
        maxTokens: 512,
      });
      if (result.subtasks?.length) {
        setSubtasks(result.subtasks.map(s => ({ title: s.title, done: false })));
      }
      if (result.good_enough?.length) {
        setGoodEnough(result.good_enough.map(g => ({ title: g.title, done: false })));
      }
      if (result.estimated_min) {
        setEstimatedMin(result.estimated_min);
      }
    } catch (err) {
      console.error('Decompose failed:', err);
    } finally {
      setDecomposing(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        ...(editBlock || {}),
        title: title.trim(),
        priority,
        estimated_min: estimatedMin,
        subtasks,
        project_id: projectId,
        good_enough: goodEnough,
        intention: intention.trim() || null,
        type: 'focus',
      });
    } finally {
      setSaving(false);
    }
  };

  const labelStyle = { fontSize: 11, fontWeight: 600, color: 'var(--t2)', marginBottom: 4, display: 'block', textTransform: 'uppercase', letterSpacing: '0.06em' };

  return (
    <Modal open={true} onClose={onClose} title={editBlock ? t('blocks.editBlock') : t('blocks.newBlock')}>
      {/* Templates */}
      {!editBlock && templates.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>{t('blocks.templates')}</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {templates.map(tpl => (
              <div key={tpl.id} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <button onClick={() => handleApplyTemplate(tpl)} style={{
                  padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer',
                  background: 'var(--surface)', color: 'var(--t1)', fontSize: 11, fontWeight: 600,
                }}>
                  {tpl.title}
                </button>
                <button onClick={() => handleDeleteTemplate(tpl.id)} title={t('blocks.deleteTemplate')} aria-label={t('blocks.deleteTemplate')} style={{
                  padding: '2px 5px', borderRadius: 4, border: 'none', cursor: 'pointer',
                  background: 'transparent', color: 'var(--t3)', fontSize: 10,
                }}>×</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <label style={labelStyle}>{t('blocks.whatsTodo')}</label>
        <div style={{ display: 'flex', gap: 6 }}>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder={t('blocks.blockTitlePlaceholder')} autoFocus
            style={{ flex: 1, padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--deep)', color: 'var(--t1)', fontSize: 14, boxSizing: 'border-box' }}
          />
          <button onClick={handleDecompose} disabled={!title.trim() || decomposing} title={t('blocks.decompose')} style={{
            padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', cursor: title.trim() && !decomposing ? 'pointer' : 'default',
            background: decomposing ? 'var(--signal)' : 'var(--surface)', color: decomposing ? 'var(--void)' : 'var(--signal)',
            fontSize: 14, fontWeight: 600, opacity: title.trim() ? 1 : 0.3, flexShrink: 0,
          }}>
            {decomposing ? '...' : '✨'}
          </button>
        </div>
      </div>

      {/* Priority */}
      <div style={{ marginBottom: 12 }}>
        <label style={labelStyle}>{t('blocks.priority')}</label>
        <div style={{ display: 'flex', gap: 6 }}>
          {PRIORITIES.map(p => (
            <button key={p.value} onClick={() => setPriority(p.value)} style={{
              flex: 1, padding: '10px 8px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: priority === p.value ? 'var(--signal)' : 'var(--surface)',
              color: priority === p.value ? 'var(--void)' : 'var(--t2)',
              fontSize: 12, fontWeight: 600,
              borderWidth: 1, borderStyle: 'solid',
              borderColor: priority === p.value ? 'var(--signal)' : 'var(--border)',
            }}>
              {p.emoji} {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Duration */}
      <div style={{ marginBottom: 12 }}>
        <label style={labelStyle}>{t('blocks.duration')}</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {[10, 15, 20, 25, 30, 45].map(m => (
            <button key={m} onClick={() => setEstimatedMin(m)} style={{
              padding: '8px 10px', borderRadius: 6, border: 'none', cursor: 'pointer',
              background: estimatedMin === m ? 'var(--teal)' : 'var(--surface)',
              color: estimatedMin === m ? 'var(--void)' : 'var(--t2)',
              fontSize: 11, fontWeight: 600,
              borderWidth: 1, borderStyle: 'solid',
              borderColor: estimatedMin === m ? 'var(--teal)' : 'var(--border)',
            }}>
              {m}m
            </button>
          ))}
        </div>
      </div>

      {/* Project */}
      {projects.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>{t('blocks.project')}</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button onClick={() => setProjectId(null)} style={{
              padding: '8px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: !projectId ? 'var(--teal)' : 'var(--surface)',
              color: !projectId ? 'var(--void)' : 'var(--t2)',
              fontSize: 11, fontWeight: 600,
              borderWidth: 1, borderStyle: 'solid',
              borderColor: !projectId ? 'var(--teal)' : 'var(--border)',
            }}>
              {t('blocks.noProject')}
            </button>
            {projects.map(p => (
              <button key={p.id} onClick={() => setProjectId(p.id)} style={{
                padding: '8px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                background: projectId === p.id ? 'var(--teal)' : 'var(--surface)',
                color: projectId === p.id ? 'var(--void)' : 'var(--t2)',
                fontSize: 11, fontWeight: 600,
                borderWidth: 1, borderStyle: 'solid',
                borderColor: projectId === p.id ? 'var(--teal)' : 'var(--border)',
              }}>
                {p.color && <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: p.color, marginRight: 2 }} />}{p.icon || '📁'} {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subtasks */}
      <div style={{ marginBottom: 12 }}>
        <label style={labelStyle}>{t('blocks.subtasks')}</label>
        {subtasks.map((st, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--t1)', padding: '4px 0' }}>
            <span>•</span>
            <span style={{ flex: 1 }}>{st.title}</span>
            <button onClick={() => setSubtasks(subtasks.filter((_, j) => j !== i))} style={{
              background: 'none', border: 'none', color: 'var(--t3)', cursor: 'pointer', fontSize: 10, padding: '2px 4px',
            }}>×</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
          <input value={newSubtask} onChange={e => setNewSubtask(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddSubtask()}
            placeholder={t('blocks.subtaskPlaceholder')}
            aria-label={t('blocks.subtasks')}
            style={{ flex: 1, padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--deep)', color: 'var(--t1)', fontSize: 12, boxSizing: 'border-box' }}
          />
          <button onClick={handleAddSubtask} aria-label={t('aria.addSubtask')} style={{ padding: '8px 12px', borderRadius: 6, border: 'none', background: 'var(--surface)', color: 'var(--t1)', cursor: 'pointer', fontSize: 12 }}>+</button>
        </div>
      </div>

      {/* Good Enough Criteria */}
      <div style={{ marginBottom: 12 }}>
        <label style={labelStyle}>{t('blocks.goodEnough')}</label>
        <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 6 }}>{t('blocks.goodEnoughHint')}</div>
        {goodEnough.map((ge, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--t1)', padding: '4px 0' }}>
            <span>☑</span>
            <span style={{ flex: 1 }}>{ge.title}</span>
            <button onClick={() => handleRemoveGoodEnough(i)} style={{
              background: 'none', border: 'none', color: 'var(--t3)', cursor: 'pointer', fontSize: 10, padding: '2px 4px',
            }}>×</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
          <input value={newGoodEnough} onChange={e => setNewGoodEnough(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddGoodEnough()}
            placeholder={t('blocks.goodEnoughPlaceholder')}
            aria-label={t('blocks.goodEnough')}
            style={{ flex: 1, padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--deep)', color: 'var(--t1)', fontSize: 12, boxSizing: 'border-box' }}
          />
          <button onClick={handleAddGoodEnough} aria-label={t('blocks.goodEnough')} style={{ padding: '8px 12px', borderRadius: 6, border: 'none', background: 'var(--surface)', color: 'var(--t1)', cursor: 'pointer', fontSize: 12 }}>+</button>
        </div>
      </div>

      {/* Implementation Intention */}
      <div style={{ marginBottom: 16 }}>
        <label style={labelStyle}>{t('blocks.intention')}</label>
        <input value={intention} onChange={e => setIntention(e.target.value)}
          placeholder={t('blocks.intentionPlaceholder')}
          aria-label={t('blocks.intention')}
          style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--deep)', color: 'var(--t1)', fontSize: 12, boxSizing: 'border-box' }}
        />
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <Button onClick={handleSave} disabled={!title.trim() || saving} style={{ flex: 1 }}>
          {editBlock ? t('blocks.save') : t('blocks.create')}
        </Button>
        {!editBlock && (
          <button onClick={handleSaveAsTemplate} disabled={!title.trim()} style={{
            padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border)', cursor: 'pointer',
            background: 'var(--surface)', color: 'var(--t2)', fontSize: 11, fontWeight: 600,
            opacity: title.trim() ? 1 : 0.4,
          }}>
            {t('blocks.saveAsTemplate')}
          </button>
        )}
      </div>

      {/* Delete option in edit mode */}
      {editBlock && (
        <button onClick={() => { if (confirm(t('blocks.deleteConfirm'))) onSave({ ...editBlock, _delete: true }); }} style={{
          width: '100%', marginTop: 8, padding: '10px', borderRadius: 8, border: '1px solid var(--red)',
          background: 'transparent', color: 'var(--red)', fontSize: 12, fontWeight: 600, cursor: 'pointer',
        }}>
          {t('blocks.delete')}
        </button>
      )}
    </Modal>
  );
}
