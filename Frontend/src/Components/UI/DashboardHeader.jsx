import { ArrowRight } from 'lucide-react'

const DashboardHeader = ({ title, description, action }) => (
  <header className="dashboard-header">
    <div>
      <p className="dashboard-eyebrow">FarmTrade workspace</p>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {action && <div className="dashboard-header-action">{action}<ArrowRight size={16} aria-hidden="true" /></div>}
  </header>
)

export default DashboardHeader
