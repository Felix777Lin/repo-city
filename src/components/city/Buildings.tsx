"use client";

import Building from "./Building";
import { BuildingData } from "@/types";

interface BuildingsProps {
  buildings: BuildingData[];
  newBuildingIds: Set<string>;
  onBuildingHover?: (building: BuildingData | null) => void;
  onBuildingClick?: (building: BuildingData) => void;
  selectedBuildingId?: string | null;
}

export default function Buildings({ buildings, newBuildingIds, onBuildingHover, onBuildingClick, selectedBuildingId }: BuildingsProps) {
  // 确保 selectedBuildingId 是有效的字符串
  const validSelectedId = typeof selectedBuildingId === 'string' ? selectedBuildingId : null;
  
  return (
    <group>
      {buildings.map((building) => {
        const isSelected = validSelectedId !== null && validSelectedId === building.id;
        return (
          <Building 
            key={building.id} 
            data={building} 
            isNew={newBuildingIds.has(building.id)}
            onHover={onBuildingHover}
            onClick={onBuildingClick}
            isSelected={isSelected}
          />
        );
      })}
    </group>
  );
}
