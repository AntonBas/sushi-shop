import { useRef } from "react";
import { Upload, X, GripVertical } from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ProductImageResponse } from "@/features/product/types/product";
import styles from "./AdminProductForm.module.css";

export interface NewImage {
  file: File;
  previewUrl: string;
}

interface SortableImageProps {
  img: ProductImageResponse;
  index: number;
  onRemove: (id: number) => void;
}

function SortableImage({ img, index, onRemove }: SortableImageProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: img.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={styles.imageItem}>
      <img src={img.url} alt={`Uploaded file ${index + 1}`} />
      <button
        type="button"
        className={styles.dragHandle}
        aria-label={`Reorder image ${index + 1}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={14} />
      </button>
      <button
        type="button"
        onClick={() => onRemove(img.id)}
        className={styles.removeBtn}
        aria-label={`Remove image ${index + 1}`}
      >
        <X size={14} />
      </button>
    </div>
  );
}

interface ProductImagesFieldProps {
  existingImages: ProductImageResponse[];
  newImages: NewImage[];
  onAdd: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveExisting: (id: number) => void;
  onRemoveNew: (index: number) => void;
  onDragEnd: (event: DragEndEvent) => void;
}

export default function ProductImagesField({
  existingImages,
  newImages,
  onAdd,
  onRemoveExisting,
  onRemoveNew,
  onDragEnd,
}: ProductImagesFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  return (
    <div className={styles.imagesSection}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
      >
        <SortableContext
          items={existingImages.map((img) => img.id)}
          strategy={rectSortingStrategy}
        >
          <div className={styles.imageGrid}>
            {existingImages.map((img, index) => (
              <SortableImage
                key={img.id}
                img={img}
                index={index}
                onRemove={onRemoveExisting}
              />
            ))}
            {newImages.map((image, index) => (
              <div key={image.previewUrl} className={styles.imageItem}>
                <img src={image.previewUrl} alt={`New upload ${index + 1}`} />
                <button
                  type="button"
                  onClick={() => onRemoveNew(index)}
                  className={styles.removeBtn}
                  aria-label={`Remove new image ${index + 1}`}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={styles.addImage}
            >
              <Upload size={20} />
              <span>Add</span>
            </button>
          </div>
        </SortableContext>
      </DndContext>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={onAdd}
        hidden
      />
    </div>
  );
}
