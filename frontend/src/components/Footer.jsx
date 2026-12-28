export function Footer({ variant = 'light' }) {
  const isDark = variant === 'dark'

  return (
    <footer
      className={
        isDark
          ? 'border-t border-white/10 bg-[#07101F]/60 py-5 text-center text-xs text-[#94A3B8] backdrop-blur-md'
          : 'border-t border-[#E2E7EE] bg-white py-5 text-center text-xs text-[#475D7A]'
      }
    >
      IT Helpdesk Portal
    </footer>
  )
}
