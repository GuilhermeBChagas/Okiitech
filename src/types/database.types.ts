export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      ai_cache: {
        Row: {
          action: string;
          created_at: string;
          param_hash: string;
          result_url: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          param_hash: string;
          result_url: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          param_hash?: string;
          result_url?: string;
        };
        Relationships: [];
      };
      ai_usage_logs: {
        Row: {
          action: string;
          created_at: string;
          estimated_cost_brl: number;
          id: string;
          ip_hash: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          estimated_cost_brl?: number;
          id?: string;
          ip_hash?: string | null;
          user_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          estimated_cost_brl?: number;
          id?: string;
          ip_hash?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      cut_batch_items: {
        Row: {
          batch_id: string;
          created_at: string;
          id: string;
          order_id: number;
          order_item_id: string;
          qty: number;
        };
        ComputedFields: never;
        Insert: {
          batch_id: string;
          created_at?: string;
          id?: string;
          order_id: number;
          order_item_id: string;
          qty: number;
        };
        Update: {
          batch_id?: string;
          created_at?: string;
          id?: string;
          order_id?: number;
          order_item_id?: string;
          qty?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'cut_batch_items_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'cut_batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cut_batch_items_order_item_id_fkey';
            columns: ['order_item_id'];
            isOneToOne: false;
            referencedRelation: 'order_items';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cut_batch_items_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
        ];
      };
      cut_batch_sheets: {
        Row: {
          batch_id: string;
          created_at: string;
          dxf_storage_path: string | null;
          id: string;
          parts_count: number;
          placements_json: NonNullable<Json>;
          sheet_index: number;
          utilization_pct: number;
        };
        ComputedFields: never;
        Insert: {
          batch_id: string;
          created_at?: string;
          dxf_storage_path?: string | null;
          id?: string;
          parts_count?: number;
          placements_json?: NonNullable<Json>;
          sheet_index: number;
          utilization_pct?: number;
        };
        Update: {
          batch_id?: string;
          created_at?: string;
          dxf_storage_path?: string | null;
          id?: string;
          parts_count?: number;
          placements_json?: NonNullable<Json>;
          sheet_index?: number;
          utilization_pct?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'cut_batch_sheets_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'cut_batches';
            referencedColumns: ['id'];
          },
        ];
      };
      cut_batches: {
        Row: {
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          gap_mm: number;
          id: string;
          margin_mm: number;
          material_code: string;
          mdf_mode: string;
          sheet_height_mm: number;
          sheet_width_mm: number;
          sheets_count: number;
          status: string;
          total_parts: number;
          updated_at: string;
          utilization_pct: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          gap_mm?: number;
          id?: string;
          margin_mm?: number;
          material_code: string;
          mdf_mode?: string;
          sheet_height_mm: number;
          sheet_width_mm: number;
          sheets_count?: number;
          status?: string;
          total_parts?: number;
          updated_at?: string;
          utilization_pct?: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          gap_mm?: number;
          id?: string;
          margin_mm?: number;
          material_code?: string;
          mdf_mode?: string;
          sheet_height_mm?: number;
          sheet_width_mm?: number;
          sheets_count?: number;
          status?: string;
          total_parts?: number;
          updated_at?: string;
          utilization_pct?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'cut_batches_material_code_fkey';
            columns: ['material_code'];
            isOneToOne: false;
            referencedRelation: 'materials';
            referencedColumns: ['code'];
          },
        ];
      };
      materials: {
        Row: {
          active: boolean;
          burn_hex: string;
          cad_type: string;
          code: string;
          cost_per_m2: number;
          crease_dash_mm: number;
          crease_gap_mm: number;
          crease_mode: string;
          kerf_mm: number;
          laser_speed_mm_s: number;
          min_qty: number;
          min_unit_price: number;
          name: string;
          safe_margin_mm: number;
          swatch_hex: string;
          thickness_mm: number;
          updated_at: string;
          weight_kg_m2: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          burn_hex?: string;
          cad_type: string;
          code: string;
          cost_per_m2: number;
          crease_dash_mm?: number;
          crease_gap_mm?: number;
          crease_mode?: string;
          kerf_mm?: number;
          laser_speed_mm_s: number;
          min_qty?: number;
          min_unit_price: number;
          name: string;
          safe_margin_mm?: number;
          swatch_hex?: string;
          thickness_mm: number;
          updated_at?: string;
          weight_kg_m2: number;
        };
        Update: {
          active?: boolean;
          burn_hex?: string;
          cad_type?: string;
          code?: string;
          cost_per_m2?: number;
          crease_dash_mm?: number;
          crease_gap_mm?: number;
          crease_mode?: string;
          kerf_mm?: number;
          laser_speed_mm_s?: number;
          min_qty?: number;
          min_unit_price?: number;
          name?: string;
          safe_margin_mm?: number;
          swatch_hex?: string;
          thickness_mm?: number;
          updated_at?: string;
          weight_kg_m2?: number;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          created_at: string;
          customization_json: NonNullable<Json>;
          depth_mm: number;
          dxf_error: string | null;
          dxf_storage_path: string | null;
          height_mm: number;
          id: string;
          lid_style: string;
          material_code: string;
          model_slug: string;
          order_id: number;
          preview_image_url: string | null;
          qty: number;
          unit_price: number;
          width_mm: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          customization_json?: NonNullable<Json>;
          depth_mm: number;
          dxf_error?: string | null;
          dxf_storage_path?: string | null;
          height_mm: number;
          id?: string;
          lid_style?: string;
          material_code: string;
          model_slug: string;
          order_id: number;
          preview_image_url?: string | null;
          qty: number;
          unit_price: number;
          width_mm: number;
        };
        Update: {
          created_at?: string;
          customization_json?: NonNullable<Json>;
          depth_mm?: number;
          dxf_error?: string | null;
          dxf_storage_path?: string | null;
          height_mm?: number;
          id?: string;
          lid_style?: string;
          material_code?: string;
          model_slug?: string;
          order_id?: number;
          preview_image_url?: string | null;
          qty?: number;
          unit_price?: number;
          width_mm?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'order_items_material_code_fkey';
            columns: ['material_code'];
            isOneToOne: false;
            referencedRelation: 'materials';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'order_items_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
        ];
      };
      orders: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          discount: number;
          id: number;
          paid_at: string | null;
          payment_external_id: string | null;
          payment_method: string | null;
          payment_payload_json: Json | null;
          payment_provider: string;
          shipping_address_json: Json | null;
          shipping_cost: number;
          shipping_service: string | null;
          status: string;
          subtotal: number;
          terms_accepted_at: string | null;
          total: number;
          tracking_code: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          discount?: number;
          id?: number;
          paid_at?: string | null;
          payment_external_id?: string | null;
          payment_method?: string | null;
          payment_payload_json?: Json | null;
          payment_provider?: string;
          shipping_address_json?: Json | null;
          shipping_cost?: number;
          shipping_service?: string | null;
          status?: string;
          subtotal?: number;
          terms_accepted_at?: string | null;
          total?: number;
          tracking_code?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          discount?: number;
          id?: number;
          paid_at?: string | null;
          payment_external_id?: string | null;
          payment_method?: string | null;
          payment_payload_json?: Json | null;
          payment_provider?: string;
          shipping_address_json?: Json | null;
          shipping_cost?: number;
          shipping_service?: string | null;
          status?: string;
          subtotal?: number;
          terms_accepted_at?: string | null;
          total?: number;
          tracking_code?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      permissions: {
        Row: {
          created_at: string;
          description: string;
          key: string;
          module: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description: string;
          key: string;
          module: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          key?: string;
          module?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          role: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string;
          id: string;
          role?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          role?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_role_fkey';
            columns: ['role'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['code'];
          },
        ];
      };
      role_permissions: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          permission_key: string;
          role_code: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          permission_key: string;
          role_code: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          permission_key?: string;
          role_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'role_permissions_permission_key_fkey';
            columns: ['permission_key'];
            isOneToOne: false;
            referencedRelation: 'permissions';
            referencedColumns: ['key'];
          },
          {
            foreignKeyName: 'role_permissions_role_code_fkey';
            columns: ['role_code'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['code'];
          },
        ];
      };
      roles: {
        Row: {
          code: string;
          created_at: string;
          description: string;
          is_system: boolean;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          description?: string;
          is_system?: boolean;
          name: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string;
          is_system?: boolean;
          name?: string;
        };
        Relationships: [];
      };
      system_settings: {
        Row: {
          description: string;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value_json: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          description?: string;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value_json: NonNullable<Json>;
        };
        Update: {
          description?: string;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value_json?: NonNullable<Json>;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_my_actor: { Args: Record<PropertyKey, never>; Returns: Json };
      get_public_shop_config: { Args: Record<PropertyKey, never>; Returns: Json };
      has_permission: { Args: { p_key: string }; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
