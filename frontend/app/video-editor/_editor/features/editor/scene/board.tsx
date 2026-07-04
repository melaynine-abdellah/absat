import { useState } from "react";
import { DroppableArea } from "./droppable";

const SceneBoard = ({
  size,
  children
}: {
  size: { width: number; height: number };
  children: React.ReactNode;
}) => {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  return (
    <DroppableArea
      id="artboard"
      onDragStateChange={setIsDraggingOver}
      style={{
        width: size.width,
        height: size.height
      }}
      className="pointer-events-auto"
    >
      <div
        style={{
          width: size.width,
          height: size.height
        }}
        className={`pointer-events-none absolute z-50 border border-white/10 transition-colors duration-200 ease-in-out ${isDraggingOver ? "border-4 border-dashed border-[var(--primary)] bg-[rgba(75,166,220,0.08)]" : "bg-transparent"} shadow-[0_0_0_5000px_var(--card)]`}
      />
      {children}
    </DroppableArea>
  );
};

export default SceneBoard;
