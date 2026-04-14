export default function CoachMessage({ message, isStreaming }) {
  const isUser = message.role === 'user';

  return (
    <div style={{
      display: 'flex',
      justifyContent: isUser ? 'flex-end' : 'flex-start',
      marginBottom: 8,
    }}>
      <div style={{
        maxWidth: '85%',
        padding: '10px 14px',
        borderRadius: isUser ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
        background: isUser ? 'var(--signal)' : 'var(--surface)',
        color: isUser ? 'var(--void)' : 'var(--t1)',
        fontSize: 13,
        lineHeight: 1.5,
        border: isUser ? 'none' : '1px solid var(--border)',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}>
        {message.content}
        {isStreaming && (
          <span aria-hidden="true" style={{ display: 'inline-block', width: 6, height: 14, background: 'var(--signal)', marginLeft: 2, animation: 'blink 1s infinite' }} />
        )}
      </div>
    </div>
  );
}
