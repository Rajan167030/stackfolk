/* eslint-disable react/prop-types */
export default function Eyebrow({ num, children, className = '', ...rest }) {
  return (
    <div className={`eyebrow ${className}`} {...rest}>
      {num && <span className="eyebrow__num">{num}</span>}
      <span>{children}</span>
    </div>
  )
}
