import { useNavigate } from 'react-router-dom';
import Card from '../../design/Card';
import { useT } from '../../core/i18n';

export default function CoachNudge({ todayBlocks, hasCheckedIn, onCheckinClick }) {
  const { t } = useT();
  const navigate = useNavigate();

  let nudge = null;

  if (!hasCheckedIn) {
    nudge = { emoji: '☀️', text: t('dashboard.checkinPrompt'), action: 'checkin' };
  } else if (todayBlocks.length === 0) {
    nudge = { emoji: '📋', text: t('dashboard.noBlocksPlanned'), action: 'blocks' };
  } else if (todayBlocks.filter(b => b.status === 'done').length === todayBlocks.length) {
    nudge = { emoji: '🏎️', text: t('dashboard.allBlocksDone'), action: null };
  } else {
    const pending = todayBlocks.filter(b => b.status === 'pending').length;
    nudge = { emoji: '🧠', text: t('dashboard.blocksRemaining', { count: pending }), action: 'coach' };
  }

  if (!nudge) return null;

  return (
    <Card
      onClick={nudge.action ? () => {
        if (nudge.action === 'checkin' && onCheckinClick) { onCheckinClick(); }
        else { navigate(`/${nudge.action}`); }
      } : undefined}
      style={{ cursor: nudge.action ? 'pointer' : undefined }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 20 }}>{nudge.emoji}</span>
        <div style={{ fontSize: 12, color: 'var(--t2)', lineHeight: 1.4 }}>{nudge.text}</div>
      </div>
    </Card>
  );
}
