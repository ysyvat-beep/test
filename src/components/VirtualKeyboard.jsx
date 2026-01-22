import React from 'react';

const VirtualKeyboard = ({ hoveredKey }) => {
  // 한글 자모 및 기능키 배열
  const keys = [
    'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 
    'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 
    'ㅍ', 'ㅎ', 'ㅏ', 'ㅑ', 'ㅓ', 'ㅕ',
    'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ',
    '지우개', '완료'
  ];

  return (
    <div className="keyboard-container" style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(6, 1fr)', // 6열 배치
      gap: '10px',
      padding: '20px',
      background: '#eee',
      borderRadius: '15px',
      marginTop: '20px',
      maxWidth: '800px'
    }}>
      {keys.map((key) => (
        <button
          key={key}
          id={`key-${key}`} // App.jsx가 이 ID를 보고 시선을 감지함
          className={`keyboard-btn ${hoveredKey === `key-${key}` ? 'hovered' : ''}`}
          style={{
            padding: '15px',
            fontSize: '1.5rem',
            fontWeight: 'bold',
            border: hoveredKey === `key-${key}` ? '3px solid blue' : '1px solid #ccc',
            background: hoveredKey === `key-${key}` ? '#e3f2fd' : 'white',
            borderRadius: '8px',
            transition: 'all 0.2s'
          }}
        >
          {key}
        </button>
      ))}
    </div>
  );
};

export default VirtualKeyboard;