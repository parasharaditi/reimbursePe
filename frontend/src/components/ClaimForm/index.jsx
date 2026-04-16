import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import FileUpload from '../FileUpload';
import { uploadAttachment, deleteAttachment } from '../../api/claims.api';
import toast from 'react-hot-toast';

// ── Type-specific sub-forms ────────────────────────────────────────────────────

const LTAForm = ({ register, errors }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div>
      <label className="label">Travel From</label>
      <input type="date" className="input" {...register('typeSpecificData.travelFrom')} />
      {errors.typeSpecificData?.travelFrom && (
        <p className="error">{errors.typeSpecificData.travelFrom.message}</p>
      )}
    </div>
    <div>
      <label className="label">Travel To</label>
      <input type="date" className="input" {...register('typeSpecificData.travelTo')} />
    </div>
    <div>
      <label className="label">Mode of Travel</label>
      <select className="input" {...register('typeSpecificData.modeOfTravel')}>
        <option value="">Select…</option>
        {['Air', 'Rail', 'Road'].map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
    </div>
    <div>
      <label className="label">Origin City</label>
      <input className="input" {...register('typeSpecificData.originCity')} />
    </div>
    <div>
      <label className="label">Destination City</label>
      <input className="input" {...register('typeSpecificData.destinationCity')} />
    </div>
  </div>
);

const SDAForm = ({ register }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div className="sm:col-span-2">
      <label className="label">Course / Certification Name</label>
      <input className="input" {...register('typeSpecificData.courseName')} />
    </div>
    <div>
      <label className="label">Training Provider</label>
      <input className="input" {...register('typeSpecificData.trainingProvider')} />
    </div>
    <div>
      <label className="label">Category</label>
      <select className="input" {...register('typeSpecificData.category')}>
        <option value="">Select…</option>
        {['Online Course', 'Certification Exam', 'Conference', 'Workshop'].map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </div>
    <div>
      <label className="label">Start Date</label>
      <input type="date" className="input" {...register('typeSpecificData.startDate')} />
    </div>
    <div>
      <label className="label">Completion Date</label>
      <input type="date" className="input" {...register('typeSpecificData.completionDate')} />
    </div>
  </div>
);

const IAForm = ({ register }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div className="sm:col-span-2">
      <label className="label">Item Purchased</label>
      <input className="input" maxLength={120} {...register('typeSpecificData.itemPurchased')} />
    </div>
    <div>
      <label className="label">Category</label>
      <select className="input" {...register('typeSpecificData.category')}>
        <option value="">Select…</option>
        {['Laptop', 'Monitor', 'Peripherals', 'Internet', 'Furniture', 'Other'].map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </div>
    <div>
      <label className="label">Purchase Date</label>
      <input type="date" className="input" {...register('typeSpecificData.purchaseDate')} />
    </div>
  </div>
);

const baseSchema = z.object({
  type: z.enum(['LTA', 'SDA', 'IA']),
  amountClaimed: z.coerce.number().positive(),
  typeSpecificData: z.record(z.any()),
});

const TYPE_FORM_MAP = { LTA: LTAForm, SDA: SDAForm, IA: IAForm };

const TYPE_LIMITS = { LTA: 150000, SDA: 50000, IA: 75000 };

const ClaimForm = ({ onSubmit, initialData, claimId, readOnly = false }) => {
  const [attachments, setAttachments] = useState(initialData?.attachments || []);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isValid, isSubmitting },
  } = useForm({
    resolver: zodResolver(baseSchema),
    defaultValues: initialData || { type: 'LTA', amountClaimed: '' },
    mode: 'onChange',
  });

  const selectedType = watch('type');
  const TypeSubForm = TYPE_FORM_MAP[selectedType];
  const limit = TYPE_LIMITS[selectedType];

  const handleUpload = async (file) => {
    if (!claimId) return;
    try {
      const { data } = await uploadAttachment(claimId, file);
      setAttachments((prev) => [...prev, data.data]);
      toast.success('File uploaded');
    } catch (err) {
      toast.error(err.response?.data?.error?.message || 'Upload failed');
    }
  };

  const handleDelete = async (fileId) => {
    if (!claimId) return;
    try {
      await deleteAttachment(claimId, fileId);
      setAttachments((prev) => prev.filter((a) => a.fileId !== fileId));
      toast.success('File removed');
    } catch (err) {
      toast.error('Delete failed');
    }
  };

  const submit = (data) => onSubmit?.({ ...data, attachments });

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-6">
      {/* Type selector */}
      <div>
        <label className="label">Claim Type</label>
        <div className="flex gap-3 flex-wrap">
          {['LTA', 'SDA', 'IA'].map((t) => (
            <label key={t} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                value={t}
                {...register('type')}
                disabled={readOnly}
                className="accent-blue-600"
              />
              <span className="text-sm font-medium">
                {t === 'LTA'
                  ? 'Leave Travel (LTA)'
                  : t === 'SDA'
                  ? 'Skill Development (SDA)'
                  : 'Infrastructure (IA)'}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Amount */}
      <div>
        <label className="label">
          Amount Claimed (₹){' '}
          {limit && <span className="text-xs text-gray-400">max ₹{limit.toLocaleString('en-IN')}</span>}
        </label>
        <input
          type="number"
          className="input"
          min="1"
          max={limit}
          disabled={readOnly}
          {...register('amountClaimed')}
        />
        {errors.amountClaimed && (
          <p className="error">{errors.amountClaimed.message}</p>
        )}
      </div>

      {/* Type-specific */}
      {TypeSubForm && (
        <fieldset disabled={readOnly}>
          <legend className="text-sm font-semibold text-gray-700 mb-3">
            {selectedType} Details
          </legend>
          <TypeSubForm register={register} errors={errors} />
        </fieldset>
      )}

      {/* Attachments */}
      <div>
        <label className="label">Supporting Documents</label>
        <FileUpload
          onUpload={readOnly ? null : handleUpload}
          onDelete={readOnly ? null : handleDelete}
          attachments={attachments}
          disabled={readOnly || !claimId}
        />
        {!claimId && (
          <p className="text-xs text-amber-600 mt-1">
            Save the draft first to enable file uploads.
          </p>
        )}
      </div>

      {!readOnly && (
        <button
          type="submit"
          disabled={!isValid || isSubmitting}
          className="btn-primary w-full disabled:opacity-50"
        >
          {isSubmitting ? 'Saving…' : 'Save Draft'}
        </button>
      )}
    </form>
  );
};

export default ClaimForm;
