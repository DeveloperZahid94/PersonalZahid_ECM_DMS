export interface MenuDefinition {
  key: string;
  label: string;
  icon: string;
  route: string;
  displayOrder?: number;
}

export interface MenuAccessItem {
  menuKey: string;
  label: string;
  icon: string;
  route: string;
  hasAccess: boolean;
}

export interface UserMenuAccess {
  userId: string;
  userEmail: string;
  userName: string;
  role: string;
  menuAccess: MenuAccessItem[];
}

export interface UpdateMenuAccessDto {
  userId: string;
  menuAccess: MenuAccessUpdateItem[];
}

export interface MenuAccessUpdateItem {
  menuKey: string;
  hasAccess: boolean;
}
