import { AlertTriangle } from 'lucide-react'
import Button from './Button'
import Modal from './Modal'

const ConfirmationDialog = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmingLabel = 'Working…',
  isConfirming = false,
  centered = false,
  onCancel,
  onConfirm,
}) => (
  <Modal open={open} title={title} description={description} onClose={onCancel} centered={centered}>
    <div className="confirmation-content">
      <span className="confirmation-icon"><AlertTriangle size={22} aria-hidden="true" /></span>
      <p>This action cannot be undone.</p>
    </div>
    <div className="modal-actions">
      <Button variant="secondary" onClick={onCancel} disabled={isConfirming}>Cancel</Button>
      <Button variant="danger" onClick={onConfirm} disabled={isConfirming}>
        {isConfirming ? confirmingLabel : confirmLabel}
      </Button>
    </div>
  </Modal>
)

export default ConfirmationDialog
