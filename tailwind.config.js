export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      keyframes: {
        // 알림 패널 팝업 등장 애니메이션 (slideIn)
        slideIn: {
          '0%':   { opacity: '0', transform: 'translateY(-10px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0)    scale(1)'    },
        },
        // 읽은 알림 섹션 아이템 페이드인 (fadeIn)
        fadeIn: {
          '0%':   { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)'   },
        },
      },
      animation: {
        slideIn: 'slideIn 0.22s ease-out both',
        fadeIn:  'fadeIn  0.35s ease-in-out both',
      },
    },
  },
  plugins: [],
};
