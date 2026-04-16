import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';

const ACCEPTED_TYPES = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

const FileUpload = ({ onUpload, onDelete, attachments = [], disabled = false }) => {
  const [uploading, setUploading] = useState(false);

  const onDrop = useCallback(
    async (acceptedFiles) => {
      if (!onUpload || disabled) return;
      setUploading(true);
      for (const file of acceptedFiles) {
        await onUpload(file);
      }
      setUploading(false);
    },
    [onUpload, disabled],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: 5 * 1024 * 1024,
    disabled: disabled || uploading,
  });

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
          ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'}
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <input {...getInputProps()} />
        {uploading ? (
          <p className="text-sm text-blue-600">Uploading…</p>
        ) : isDragActive ? (
          <p className="text-sm text-blue-600">Drop files here…</p>
        ) : (
          <div>
            <p className="text-sm text-gray-600">
              Drag & drop files here, or{' '}
              <span className="text-blue-600 underline">browse</span>
            </p>
            <p className="text-xs text-gray-400 mt-1">PDF, JPEG, PNG — max 5 MB each</p>
          </div>
        )}
      </div>

      {attachments.length > 0 && (
        <ul className="divide-y divide-gray-100 rounded border border-gray-200">
          {attachments.map((att) => (
            <li
              key={att.fileId}
              className="flex items-center justify-between px-3 py-2 text-sm"
            >
              <a
                href={`/api/attachments/${att.fileId}`}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline truncate max-w-xs"
              >
                {att.filename}
              </a>
              {onDelete && !disabled && (
                <button
                  type="button"
                  onClick={() => onDelete(att.fileId)}
                  className="ml-3 text-xs text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default FileUpload;
