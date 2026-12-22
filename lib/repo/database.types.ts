/**
 * Supabase schema types for the `public` schema, mirroring EVERY migration under supabase/migrations/
 * (the header used to name four of them; that list went stale by 0006 and was never true again).
 *
 * HAND-AUTHORED to mirror `supabase gen types typescript --local`. Regenerate from the live local
 * schema once the database is reachable and commit the result verbatim:
 *
 *   supabase gen types typescript --local > lib/repo/database.types.ts
 *
 * The repo layer (lib/repo/*) keys only on table and column names, so regenerating is a fidelity
 * check, not a rewrite. Keep this in sync with supabase/migrations/*.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      color_band: {
        Row: { band: string; display_name: string; position: number };
        Insert: { band: string; display_name: string; position: number };
        Update: { band?: string; display_name?: string; position?: number };
        Relationships: [];
      };
      type_color_map: {
        Row: { card_type: string; band: string };
        Insert: { card_type: string; band: string };
        Update: { card_type?: string; band?: string };
        Relationships: [
          {
            foreignKeyName: "type_color_map_band_fkey";
            columns: ["band"];
            referencedRelation: "color_band";
            referencedColumns: ["band"];
          },
        ];
      };
      catalog_card: {
        Row: {
          tcgdex_id: string;
          name: string;
          dex_id: number[];
          set_id: string | null;
          set_name: string | null;
          set_series: string | null;
          local_id: string | null;
          rarity: string | null;
          types: string[];
          stage: string | null;
          evolve_from: string | null;
          illustrator: string | null;
          hp: number | null;
          variants: Json;
          artwork_group_id: string | null;
          artwork_hash: string | null;
          artwork_group_locked: boolean;
          card_class: string;
          is_digital_only: boolean;
          image_url: string | null;
          price_low: number | null;
          price_market: number | null;
          source: string;
          /** 0033 (UIL-127b): the stand-in's owner; null for a mirror row. */
          owner_id: string | null;
          locale: string;
          set_card_count_official: number | null;
          set_release_date: string | null;
          /** 0042: stand-ins only — the real cards shown when she kept it; null = never kept. */
          stand_in_kept_candidate_ids: string[] | null;
        };
        Insert: {
          tcgdex_id: string;
          name: string;
          dex_id?: number[];
          set_id?: string | null;
          set_name?: string | null;
          set_series?: string | null;
          local_id?: string | null;
          rarity?: string | null;
          types?: string[];
          stage?: string | null;
          evolve_from?: string | null;
          illustrator?: string | null;
          hp?: number | null;
          variants?: Json;
          artwork_group_id?: string | null;
          artwork_hash?: string | null;
          artwork_group_locked?: boolean;
          card_class?: string;
          is_digital_only?: boolean;
          image_url?: string | null;
          price_low?: number | null;
          price_market?: number | null;
          source?: string;
          owner_id?: string | null;
          locale?: string;
          set_card_count_official?: number | null;
          set_release_date?: string | null;
          stand_in_kept_candidate_ids?: string[] | null;
        };
        Update: {
          tcgdex_id?: string;
          name?: string;
          dex_id?: number[];
          set_id?: string | null;
          set_name?: string | null;
          set_series?: string | null;
          local_id?: string | null;
          rarity?: string | null;
          types?: string[];
          stage?: string | null;
          evolve_from?: string | null;
          illustrator?: string | null;
          hp?: number | null;
          variants?: Json;
          artwork_group_id?: string | null;
          artwork_hash?: string | null;
          artwork_group_locked?: boolean;
          card_class?: string;
          is_digital_only?: boolean;
          image_url?: string | null;
          price_low?: number | null;
          price_market?: number | null;
          source?: string;
          owner_id?: string | null;
          locale?: string;
          set_card_count_official?: number | null;
          set_release_date?: string | null;
          stand_in_kept_candidate_ids?: string[] | null;
        };
        Relationships: [];
      };
      haul: {
        Row: {
          id: string;
          owner_id: string;
          date: string;
          source: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          date?: string;
          source: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          date?: string;
          source?: string;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      bulk_unit: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          sort_order: number;
          is_default: boolean;
          capacity: number | null;
          kind: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          name: string;
          sort_order?: number;
          is_default?: boolean;
          capacity?: number | null;
          kind?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          sort_order?: number;
          is_default?: boolean;
          capacity?: number | null;
          kind?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      binder: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          type: string;
          pages: number;
          pockets_per_page: number;
          back_half_start_page: number | null;
          is_active: boolean;
          notes: string | null;
          created_at: string;
          /** 0043: the binder browser's sort inside each band (alpha | dex | set | new). */
          browse_sort: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          name: string;
          type: string;
          pages?: number;
          pockets_per_page?: number;
          back_half_start_page?: number | null;
          is_active?: boolean;
          notes?: string | null;
          created_at?: string;
          browse_sort?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          type?: string;
          pages?: number;
          pockets_per_page?: number;
          back_half_start_page?: number | null;
          is_active?: boolean;
          notes?: string | null;
          created_at?: string;
          browse_sort?: string;
        };
        Relationships: [];
      };
      collection: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          definition_type: string;
          current_binder_ids: string[];
          target_catalog_card_ids: string[];
          status: string;
          mode: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          name: string;
          definition_type?: string;
          current_binder_ids?: string[];
          target_catalog_card_ids?: string[];
          status?: string;
          mode?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          definition_type?: string;
          current_binder_ids?: string[];
          target_catalog_card_ids?: string[];
          status?: string;
          mode?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      evolution_line: {
        Row: {
          id: string;
          owner_id: string;
          root_dex_id: number;
          color_band: string;
          binder_id: string | null;
          half: string;
          status: string;
          extra_pocket: string | null;
          /** 0038 (UIL-133): 'plain', 'trainer:<name>', 'region:…', 'dark' or 'light'; null until stamped. */
          form: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          root_dex_id: number;
          color_band: string;
          binder_id?: string | null;
          half?: string;
          status?: string;
          extra_pocket?: string | null;
          form?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          root_dex_id?: number;
          color_band?: string;
          binder_id?: string | null;
          half?: string;
          status?: string;
          extra_pocket?: string | null;
          form?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "evolution_line_color_band_fkey";
            columns: ["color_band"];
            referencedRelation: "color_band";
            referencedColumns: ["band"];
          },
          {
            foreignKeyName: "evolution_line_binder_id_fkey";
            columns: ["binder_id"];
            referencedRelation: "binder";
            referencedColumns: ["id"];
          },
        ];
      };
      /** Copies she removed that her Dex export still lists (UIL-089, migration 0020). */
      removed_presence: {
        Row: {
          id: string;
          owner_id: string;
          catalog_card_id: string;
          dex_variant_raw: string;
          count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          catalog_card_id: string;
          dex_variant_raw: string;
          count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          catalog_card_id?: string;
          dex_variant_raw?: string;
          count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "removed_presence_catalog_card_id_fkey";
            columns: ["catalog_card_id"];
            referencedRelation: "catalog_card";
            referencedColumns: ["tcgdex_id"];
          },
        ];
      };
      dex_presence: {
        Row: {
          id: string;
          owner_id: string;
          catalog_card_id: string;
          dex_variant_raw: string;
          quantity: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          catalog_card_id: string;
          dex_variant_raw: string;
          quantity: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          catalog_card_id?: string;
          dex_variant_raw?: string;
          quantity?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dex_presence_catalog_card_id_fkey";
            columns: ["catalog_card_id"];
            referencedRelation: "catalog_card";
            referencedColumns: ["tcgdex_id"];
          },
        ];
      };
      dex_import: {
        Row: {
          owner_id: string;
          file_total: number;
          row_count: number;
          imported_at: string;
        };
        Insert: {
          owner_id?: string;
          file_total: number;
          row_count: number;
          imported_at?: string;
        };
        Update: {
          owner_id?: string;
          file_total?: number;
          row_count?: number;
          imported_at?: string;
        };
        Relationships: [];
      };
      onboarding: {
        Row: { owner_id: string; tutorial_done_at: string };
        Insert: { owner_id?: string; tutorial_done_at?: string };
        Update: { owner_id?: string; tutorial_done_at?: string };
        Relationships: [];
      };
      presence_group: {
        Row: {
          id: string;
          owner_id: string;
          catalog_card_id: string;
          dex_variant_raw: string;
          desired_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          catalog_card_id: string;
          dex_variant_raw: string;
          desired_count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          catalog_card_id?: string;
          dex_variant_raw?: string;
          desired_count?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "presence_group_catalog_card_id_fkey";
            columns: ["catalog_card_id"];
            referencedRelation: "catalog_card";
            referencedColumns: ["tcgdex_id"];
          },
        ];
      };
      copy: {
        Row: {
          id: string;
          owner_id: string;
          catalog_card_id: string;
          variant: string;
          dex_variant_raw: string | null;
          presence_group_id: string;
          haul_id: string | null;
          acquired_at: string | null;
          role: string;
          binder_id: string | null;
          binder_half: string | null;
          color_band: string | null;
          line_slot_id: string | null;
          bulk_unit_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          catalog_card_id: string;
          variant?: string;
          dex_variant_raw?: string | null;
          presence_group_id: string;
          haul_id?: string | null;
          acquired_at?: string | null;
          role?: string;
          binder_id?: string | null;
          binder_half?: string | null;
          color_band?: string | null;
          line_slot_id?: string | null;
          bulk_unit_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          catalog_card_id?: string;
          variant?: string;
          dex_variant_raw?: string | null;
          presence_group_id?: string;
          haul_id?: string | null;
          acquired_at?: string | null;
          role?: string;
          binder_id?: string | null;
          binder_half?: string | null;
          color_band?: string | null;
          line_slot_id?: string | null;
          bulk_unit_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "copy_catalog_card_id_fkey";
            columns: ["catalog_card_id"];
            referencedRelation: "catalog_card";
            referencedColumns: ["tcgdex_id"];
          },
          {
            foreignKeyName: "copy_presence_group_id_fkey";
            columns: ["presence_group_id"];
            referencedRelation: "presence_group";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "copy_haul_id_fkey";
            columns: ["haul_id"];
            referencedRelation: "haul";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "copy_binder_id_fkey";
            columns: ["binder_id"];
            referencedRelation: "binder";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "copy_color_band_fkey";
            columns: ["color_band"];
            referencedRelation: "color_band";
            referencedColumns: ["band"];
          },
          {
            foreignKeyName: "copy_line_slot_fk";
            columns: ["line_slot_id"];
            referencedRelation: "line_slot";
            referencedColumns: ["id"];
          },
        ];
      };
      line_slot: {
        Row: {
          id: string;
          owner_id: string;
          line_id: string;
          stage_index: number;
          stage: string;
          state: string;
          copy_id: string | null;
          target_catalog_card_id: string | null;
          note: string | null;
          resolved_decision_kind: string | null;
          stage_choice: string | null;
          resolved_decision_choice: string | null;
          resolved_decision_collection_id: string | null;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          line_id: string;
          stage_index: number;
          stage: string;
          state: string;
          copy_id?: string | null;
          target_catalog_card_id?: string | null;
          note?: string | null;
          resolved_decision_kind?: string | null;
          stage_choice?: string | null;
          resolved_decision_choice?: string | null;
          resolved_decision_collection_id?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string;
          line_id?: string;
          stage_index?: number;
          stage?: string;
          state?: string;
          copy_id?: string | null;
          target_catalog_card_id?: string | null;
          note?: string | null;
          resolved_decision_kind?: string | null;
          stage_choice?: string | null;
          resolved_decision_choice?: string | null;
          resolved_decision_collection_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "line_slot_line_id_fkey";
            columns: ["line_id"];
            referencedRelation: "evolution_line";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "line_slot_copy_id_fkey";
            columns: ["copy_id"];
            referencedRelation: "copy";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "line_slot_resolved_decision_collection_id_fkey";
            columns: ["resolved_decision_collection_id"];
            referencedRelation: "collection";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "line_slot_target_catalog_card_id_fkey";
            columns: ["target_catalog_card_id"];
            referencedRelation: "catalog_card";
            referencedColumns: ["tcgdex_id"];
          },
        ];
      };
      wishlist_item: {
        Row: {
          id: string;
          owner_id: string;
          line_slot_id: string | null;
          required_dex_id: number | null;
          required_type: string | null;
          required_stage: string | null;
          chosen_catalog_card_id: string | null;
          alternate_catalog_card_ids: string[];
          held_for_binder_id: string | null;
          will_live_in_specialty: boolean;
          created_at: string;
          resolved_at: string | null;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          line_slot_id?: string | null;
          required_dex_id?: number | null;
          required_type?: string | null;
          required_stage?: string | null;
          chosen_catalog_card_id?: string | null;
          alternate_catalog_card_ids?: string[];
          held_for_binder_id?: string | null;
          will_live_in_specialty?: boolean;
          created_at?: string;
          resolved_at?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string;
          line_slot_id?: string | null;
          required_dex_id?: number | null;
          required_type?: string | null;
          required_stage?: string | null;
          chosen_catalog_card_id?: string | null;
          alternate_catalog_card_ids?: string[];
          held_for_binder_id?: string | null;
          will_live_in_specialty?: boolean;
          created_at?: string;
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "wishlist_item_line_slot_id_fkey";
            columns: ["line_slot_id"];
            referencedRelation: "line_slot";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wishlist_item_chosen_catalog_card_id_fkey";
            columns: ["chosen_catalog_card_id"];
            referencedRelation: "catalog_card";
            referencedColumns: ["tcgdex_id"];
          },
          {
            foreignKeyName: "wishlist_item_held_for_binder_id_fkey";
            columns: ["held_for_binder_id"];
            referencedRelation: "binder";
            referencedColumns: ["id"];
          },
        ];
      };
      binder_block: {
        Row: {
          id: string;
          owner_id: string;
          binder_id: string;
          half: string;
          pocket_count: number;
          purpose: string;
          material: string;
          copy_id: string | null;
          line_id: string | null;
          line_slot_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          binder_id: string;
          half: string;
          pocket_count?: number;
          purpose: string;
          material: string;
          copy_id?: string | null;
          line_id?: string | null;
          line_slot_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          binder_id?: string;
          half?: string;
          pocket_count?: number;
          purpose?: string;
          material?: string;
          copy_id?: string | null;
          line_id?: string | null;
          line_slot_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "binder_block_binder_id_fkey";
            columns: ["binder_id"];
            referencedRelation: "binder";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "binder_block_copy_id_fkey";
            columns: ["copy_id"];
            referencedRelation: "copy";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "binder_block_line_id_fkey";
            columns: ["line_id"];
            referencedRelation: "evolution_line";
            referencedColumns: ["id"];
          },
        ];
      };
      placement_decision: {
        Row: {
          id: string;
          owner_id: string;
          haul_id: string | null;
          copy_id: string | null;
          decision: string;
          reason: string;
          resolved_by: string;
          created_at: string;
          line_id: string | null;
          line_slot_id: string | null;
          catalog_card_id: string | null;
          variant: string | null;
          dex_variant_raw: string | null;
          overrides: string[];
        };
        Insert: {
          id?: string;
          owner_id?: string;
          haul_id?: string | null;
          copy_id?: string | null;
          decision: string;
          reason: string;
          resolved_by: string;
          created_at?: string;
          line_id?: string | null;
          line_slot_id?: string | null;
          catalog_card_id?: string | null;
          variant?: string | null;
          dex_variant_raw?: string | null;
          overrides?: string[];
        };
        Update: {
          id?: string;
          owner_id?: string;
          haul_id?: string | null;
          copy_id?: string | null;
          decision?: string;
          reason?: string;
          resolved_by?: string;
          created_at?: string;
          line_id?: string | null;
          line_slot_id?: string | null;
          catalog_card_id?: string | null;
          variant?: string | null;
          dex_variant_raw?: string | null;
          overrides?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "placement_decision_haul_id_fkey";
            columns: ["haul_id"];
            referencedRelation: "haul";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "placement_decision_copy_id_fkey";
            columns: ["copy_id"];
            referencedRelation: "copy";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "placement_decision_line_id_fkey";
            columns: ["line_id"];
            referencedRelation: "evolution_line";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "placement_decision_line_slot_id_fkey";
            columns: ["line_slot_id"];
            referencedRelation: "line_slot";
            referencedColumns: ["id"];
          },
        ];
      };
      unresolved_entry: {
        Row: {
          id: string;
          owner_id: string;
          dex_id: string;
          dex_set_name: string | null;
          dex_series: string | null;
          dex_number: string | null;
          dex_name: string | null;
          dex_variant_raw: string;
          quantity: number;
          locale: string | null;
          reason: string;
          status: string;
          first_seen_sync: string;
          last_retry_sync: string | null;
          retry_count: number;
          manual_match_id: string | null;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          dex_id: string;
          dex_set_name?: string | null;
          dex_series?: string | null;
          dex_number?: string | null;
          dex_name?: string | null;
          dex_variant_raw?: string;
          quantity?: number;
          locale?: string | null;
          reason: string;
          status?: string;
          first_seen_sync?: string;
          last_retry_sync?: string | null;
          retry_count?: number;
          manual_match_id?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string;
          dex_id?: string;
          dex_set_name?: string | null;
          dex_series?: string | null;
          dex_number?: string | null;
          dex_name?: string | null;
          dex_variant_raw?: string;
          quantity?: number;
          locale?: string | null;
          reason?: string;
          status?: string;
          first_seen_sync?: string;
          last_retry_sync?: string | null;
          retry_count?: number;
          manual_match_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "unresolved_entry_manual_match_id_fkey";
            columns: ["manual_match_id"];
            referencedRelation: "catalog_card";
            referencedColumns: ["tcgdex_id"];
          },
        ];
      };
      set_alias: {
        Row: {
          /** 0033 (UIL-127b): whose alias this is; defaults to auth.uid(). */
          owner_id: string;
          locale: string;
          dex_code: string;
          tcgdex_set_id: string;
          source: string;
          created_at: string;
        };
        Insert: {
          owner_id?: string;
          locale: string;
          dex_code: string;
          tcgdex_set_id: string;
          source?: string;
          created_at?: string;
        };
        Update: {
          owner_id?: string;
          locale?: string;
          dex_code?: string;
          tcgdex_set_id?: string;
          source?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      last_sync_snapshot: {
        Row: { id: string; owner_id: string; snapshot: Json; created_at: string };
        Insert: { id?: string; owner_id?: string; snapshot: Json; created_at?: string };
        Update: { id?: string; owner_id?: string; snapshot?: Json; created_at?: string };
        Relationships: [];
      };
      owner_band_order: {
        Row: { owner_id: string; band: string; position: number };
        Insert: { owner_id?: string; band: string; position: number };
        Update: { owner_id?: string; band?: string; position?: number };
        Relationships: [];
      };
      owner_type_band: {
        Row: { owner_id: string; card_type: string; band: string };
        Insert: { owner_id?: string; card_type: string; band: string };
        Update: { owner_id?: string; card_type?: string; band?: string };
        Relationships: [];
      };
    };
    Views: {
      binder_section: {
        Row: {
          binder_id: string | null;
          half: string | null;
          capacity: number | null;
          shelved_count: number | null;
          block_pockets: number | null;
          open_placeholders: number | null;
          free_pockets: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      /**
       * Atomic write applier for all three commit paths — haul, sync, and backfill
       * (migrations 0006_commit_rpc.sql + 0007_backfill_ops.sql).
       * SECURITY INVOKER: runs the whole ordered write set inside one transaction under the caller's
       * RLS. `payload` is a `{ ops, resync_group_ids }` object (see lib/repo/write-ops.ts).
       */
      apply_write_ops: {
        Args: { payload: Json };
        Returns: undefined;
      };
      /**
       * Swap her stand-in for the real TCGdex card (0039_stand_in_swap.sql, UIL-060 Half 2). SECURITY INVOKER;
       * repoints every reference, then deletes the stand-in, in one transaction.
       */
      swap_stand_in: {
        Args: { stand_in_id: string; real_id: string };
        Returns: undefined;
      };
      /**
       * Point ONE waiting copy at a different catalog card, moving its count between the two Dex keys
       * (0040_rematch_copy.sql). SECURITY INVOKER; refuses a shelved copy.
       */
      rematch_copy: {
        Args: { p_copy_id: string; p_card_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
