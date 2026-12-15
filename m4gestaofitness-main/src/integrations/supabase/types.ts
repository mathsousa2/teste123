export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      _backup_extras_rdp_20260810: {
        Row: {
          category: string | null
          created_at: string | null
          end_month: number | null
          end_year: number | null
          id: string | null
          installments_total: number | null
          kind: string | null
          label: string | null
          meta: Json | null
          monthly_value: number | null
          notes: string | null
          row_id: string | null
          start_month: number | null
          start_year: number | null
          unit_id: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          end_month?: number | null
          end_year?: number | null
          id?: string | null
          installments_total?: number | null
          kind?: string | null
          label?: string | null
          meta?: Json | null
          monthly_value?: number | null
          notes?: string | null
          row_id?: string | null
          start_month?: number | null
          start_year?: number | null
          unit_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          end_month?: number | null
          end_year?: number | null
          id?: string | null
          installments_total?: number | null
          kind?: string | null
          label?: string | null
          meta?: Json | null
          monthly_value?: number | null
          notes?: string | null
          row_id?: string | null
          start_month?: number | null
          start_year?: number | null
          unit_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: []
      }
      amortizacao_metas: {
        Row: {
          created_at: string
          unit_id: string
          updated_at: string
          updated_by: string | null
          valor_mensal: number
        }
        Insert: {
          created_at?: string
          unit_id: string
          updated_at?: string
          updated_by?: string | null
          valor_mensal?: number
        }
        Update: {
          created_at?: string
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
          valor_mensal?: number
        }
        Relationships: [
          {
            foreignKeyName: "amortizacao_metas_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: true
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      app_flags: {
        Row: {
          atualizado_em: string
          chave: string
          ligado: boolean
        }
        Insert: {
          atualizado_em?: string
          chave: string
          ligado?: boolean
        }
        Update: {
          atualizado_em?: string
          chave?: string
          ligado?: boolean
        }
        Relationships: []
      }
      banco_conciliacoes: {
        Row: {
          automatica: boolean
          competencia_ano: number
          competencia_mes: number
          confianca: number | null
          confirmada_por: string | null
          criada_em: string
          destino: string
          id: string
          label: string | null
          lote_id: string
          notas: string | null
          row_id: string | null
          substitui_fixa: boolean
          transacao_id: string
          unit_id: string
          valor: number
        }
        Insert: {
          automatica?: boolean
          competencia_ano: number
          competencia_mes: number
          confianca?: number | null
          confirmada_por?: string | null
          criada_em?: string
          destino: string
          id?: string
          label?: string | null
          lote_id?: string
          notas?: string | null
          row_id?: string | null
          substitui_fixa: boolean
          transacao_id: string
          unit_id: string
          valor: number
        }
        Update: {
          automatica?: boolean
          competencia_ano?: number
          competencia_mes?: number
          confianca?: number | null
          confirmada_por?: string | null
          criada_em?: string
          destino?: string
          id?: string
          label?: string | null
          lote_id?: string
          notas?: string | null
          row_id?: string | null
          substitui_fixa?: boolean
          transacao_id?: string
          unit_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "banco_conciliacoes_transacao_id_fkey"
            columns: ["transacao_id"]
            isOneToOne: false
            referencedRelation: "banco_transacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_conciliacoes_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_conexoes: {
        Row: {
          ambiente: string
          ativa: boolean
          banco: string
          cert_env: string | null
          certificado_secret_id: string | null
          certificado_valido_ate: string | null
          client_id_secret_id: string | null
          client_secret_secret_id: string | null
          criada_em: string
          entidade_id: string
          id: string
          ultima_sync_em: string | null
        }
        Insert: {
          ambiente?: string
          ativa?: boolean
          banco?: string
          cert_env?: string | null
          certificado_secret_id?: string | null
          certificado_valido_ate?: string | null
          client_id_secret_id?: string | null
          client_secret_secret_id?: string | null
          criada_em?: string
          entidade_id: string
          id?: string
          ultima_sync_em?: string | null
        }
        Update: {
          ambiente?: string
          ativa?: boolean
          banco?: string
          cert_env?: string | null
          certificado_secret_id?: string | null
          certificado_valido_ate?: string | null
          client_id_secret_id?: string | null
          client_secret_secret_id?: string | null
          criada_em?: string
          entidade_id?: string
          id?: string
          ultima_sync_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "banco_conexoes_entidade_id_fkey"
            columns: ["entidade_id"]
            isOneToOne: false
            referencedRelation: "entidades_juridicas"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_contas: {
        Row: {
          agencia: string
          apelido: string | null
          ativa: boolean
          conexao_id: string
          criada_em: string
          id: string
          numero: string
          unit_id: string | null
        }
        Insert: {
          agencia: string
          apelido?: string | null
          ativa?: boolean
          conexao_id: string
          criada_em?: string
          id?: string
          numero: string
          unit_id?: string | null
        }
        Update: {
          agencia?: string
          apelido?: string | null
          ativa?: boolean
          conexao_id?: string
          criada_em?: string
          id?: string
          numero?: string
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "banco_contas_conexao_id_fkey"
            columns: ["conexao_id"]
            isOneToOne: false
            referencedRelation: "banco_conexoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_contas_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_contrapartes: {
        Row: {
          apelido: string | null
          competencia_offset_meses: number
          criada_em: string
          criada_por: string | null
          documento: string
          id: string
          nome: string
          notas: string | null
          row_id: string | null
          tipo: string
        }
        Insert: {
          apelido?: string | null
          competencia_offset_meses?: number
          criada_em?: string
          criada_por?: string | null
          documento: string
          id?: string
          nome: string
          notas?: string | null
          row_id?: string | null
          tipo: string
        }
        Update: {
          apelido?: string | null
          competencia_offset_meses?: number
          criada_em?: string
          criada_por?: string | null
          documento?: string
          id?: string
          nome?: string
          notas?: string | null
          row_id?: string | null
          tipo?: string
        }
        Relationships: []
      }
      banco_saldos: {
        Row: {
          aplicado: number | null
          bloqueado: number | null
          bruto: Json
          conta_id: string
          data: string
          disponivel: number | null
          id: string
          lido_em: string
          moeda: string
        }
        Insert: {
          aplicado?: number | null
          bloqueado?: number | null
          bruto: Json
          conta_id: string
          data: string
          disponivel?: number | null
          id?: string
          lido_em?: string
          moeda?: string
        }
        Update: {
          aplicado?: number | null
          bloqueado?: number | null
          bruto?: Json
          conta_id?: string
          data?: string
          disponivel?: number | null
          id?: string
          lido_em?: string
          moeda?: string
        }
        Relationships: [
          {
            foreignKeyName: "banco_saldos_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "banco_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_sync_execucoes: {
        Row: {
          conexao_id: string
          conta_id: string | null
          erro: string | null
          fim: string | null
          id: string
          inicio: string
          janela_ate: string | null
          janela_de: string | null
          linhas_novas: number
          linhas_repetidas: number
          paginas_lidas: number
          status: string
        }
        Insert: {
          conexao_id: string
          conta_id?: string | null
          erro?: string | null
          fim?: string | null
          id?: string
          inicio?: string
          janela_ate?: string | null
          janela_de?: string | null
          linhas_novas?: number
          linhas_repetidas?: number
          paginas_lidas?: number
          status?: string
        }
        Update: {
          conexao_id?: string
          conta_id?: string | null
          erro?: string | null
          fim?: string | null
          id?: string
          inicio?: string
          janela_ate?: string | null
          janela_de?: string | null
          linhas_novas?: number
          linhas_repetidas?: number
          paginas_lidas?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "banco_sync_execucoes_conexao_id_fkey"
            columns: ["conexao_id"]
            isOneToOne: false
            referencedRelation: "banco_conexoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_sync_execucoes_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "banco_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_sync_pedidos: {
        Row: {
          conta_id: string
          erro: string | null
          execucao_id: string | null
          fim: string | null
          id: string
          inicio: string | null
          janela_ate: string
          janela_de: string
          pedido_em: string
          pedido_por: string | null
          status: string
        }
        Insert: {
          conta_id: string
          erro?: string | null
          execucao_id?: string | null
          fim?: string | null
          id?: string
          inicio?: string | null
          janela_ate: string
          janela_de: string
          pedido_em?: string
          pedido_por?: string | null
          status?: string
        }
        Update: {
          conta_id?: string
          erro?: string | null
          execucao_id?: string | null
          fim?: string | null
          id?: string
          inicio?: string | null
          janela_ate?: string
          janela_de?: string
          pedido_em?: string
          pedido_por?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "banco_sync_pedidos_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "banco_contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_sync_pedidos_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "banco_sync_execucoes"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_transacoes: {
        Row: {
          bruto: Json
          complemento: string | null
          conta_id: string
          contraparte_transacao_id: string | null
          credito_debito: string
          data_lancamento: string
          documento: string | null
          hash_dedupe: string
          historico: string
          id: string
          id_externo: string | null
          importada_em: string
          ocorrencia: number
          origem: string
          substituida_por: string | null
          transferencia_interna: boolean
          valor: number
        }
        Insert: {
          bruto: Json
          complemento?: string | null
          conta_id: string
          contraparte_transacao_id?: string | null
          credito_debito: string
          data_lancamento: string
          documento?: string | null
          hash_dedupe: string
          historico: string
          id?: string
          id_externo?: string | null
          importada_em?: string
          ocorrencia?: number
          origem: string
          substituida_por?: string | null
          transferencia_interna?: boolean
          valor: number
        }
        Update: {
          bruto?: Json
          complemento?: string | null
          conta_id?: string
          contraparte_transacao_id?: string | null
          credito_debito?: string
          data_lancamento?: string
          documento?: string | null
          hash_dedupe?: string
          historico?: string
          id?: string
          id_externo?: string | null
          importada_em?: string
          ocorrencia?: number
          origem?: string
          substituida_por?: string | null
          transferencia_interna?: boolean
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "banco_transacoes_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "banco_contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_transacoes_contraparte_transacao_id_fkey"
            columns: ["contraparte_transacao_id"]
            isOneToOne: false
            referencedRelation: "banco_transacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_transacoes_substituida_por_fkey"
            columns: ["substituida_por"]
            isOneToOne: false
            referencedRelation: "banco_transacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      care_access_requests: {
        Row: {
          created_at: string
          email: string
          handled_at: string | null
          handled_by: string | null
          id: string
          machine_code: string | null
          name: string
          phone: string | null
          status: Database["public"]["Enums"]["care_access_request_status"]
          unit_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          machine_code?: string | null
          name: string
          phone?: string | null
          status?: Database["public"]["Enums"]["care_access_request_status"]
          unit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          machine_code?: string | null
          name?: string
          phone?: string | null
          status?: Database["public"]["Enums"]["care_access_request_status"]
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_access_requests_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_brands: {
        Row: {
          created_at: string
          default_selection_system_id: string | null
          id: string
          name: string
          sector: Database["public"]["Enums"]["care_sector"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          default_selection_system_id?: string | null
          id?: string
          name: string
          sector: Database["public"]["Enums"]["care_sector"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_selection_system_id?: string | null
          id?: string
          name?: string
          sector?: Database["public"]["Enums"]["care_sector"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_brands_default_selection_system_id_fkey"
            columns: ["default_selection_system_id"]
            isOneToOne: false
            referencedRelation: "care_selection_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      care_device_sync: {
        Row: {
          device_id: string
          error_count: number
          id: string
          last_error: string | null
          last_seen_at: string
          oldest_pending_at: string | null
          pending_count: number
          platform: string | null
          unit_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          device_id: string
          error_count?: number
          id?: string
          last_error?: string | null
          last_seen_at?: string
          oldest_pending_at?: string | null
          pending_count?: number
          platform?: string | null
          unit_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          device_id?: string
          error_count?: number
          id?: string
          last_error?: string | null
          last_seen_at?: string
          oldest_pending_at?: string | null
          pending_count?: number
          platform?: string | null
          unit_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_device_sync_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_floorplans: {
        Row: {
          created_at: string
          data: Json
          id: string
          name: string
          unit_id: string
        }
        Insert: {
          created_at?: string
          data: Json
          id?: string
          name?: string
          unit_id: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          name?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_floorplans_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_invites: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          authorized_at: string | null
          authorized_by: string | null
          created_at: string
          denial_reason: string | null
          display_name: string | null
          email: string
          entrega_em: string | null
          entrega_motivo: string | null
          id: string
          invited_by: string | null
          requires_authorization: boolean
          resend_id: string | null
          role: Database["public"]["Enums"]["care_role"]
          send_error: string | null
          sent_at: string | null
          status: string
          status_entrega: string | null
          unit_ids: string[]
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          authorized_at?: string | null
          authorized_by?: string | null
          created_at?: string
          denial_reason?: string | null
          display_name?: string | null
          email: string
          entrega_em?: string | null
          entrega_motivo?: string | null
          id?: string
          invited_by?: string | null
          requires_authorization?: boolean
          resend_id?: string | null
          role: Database["public"]["Enums"]["care_role"]
          send_error?: string | null
          sent_at?: string | null
          status?: string
          status_entrega?: string | null
          unit_ids?: string[]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          authorized_at?: string | null
          authorized_by?: string | null
          created_at?: string
          denial_reason?: string | null
          display_name?: string | null
          email?: string
          entrega_em?: string | null
          entrega_motivo?: string | null
          id?: string
          invited_by?: string | null
          requires_authorization?: boolean
          resend_id?: string | null
          role?: Database["public"]["Enums"]["care_role"]
          send_error?: string | null
          sent_at?: string | null
          status?: string
          status_entrega?: string | null
          unit_ids?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      care_load_maintenance: {
        Row: {
          load_type: Database["public"]["Enums"]["care_load_type"]
          parts_notes: string | null
          preventive_notes: string | null
          updated_at: string
        }
        Insert: {
          load_type: Database["public"]["Enums"]["care_load_type"]
          parts_notes?: string | null
          preventive_notes?: string | null
          updated_at?: string
        }
        Update: {
          load_type?: Database["public"]["Enums"]["care_load_type"]
          parts_notes?: string | null
          preventive_notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      care_machine_changes: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          field: string
          id: string
          machine_id: string
          new_value: string
          old_value: string | null
          reason: string | null
          requested_by: string
          status: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          field: string
          id?: string
          machine_id: string
          new_value: string
          old_value?: string | null
          reason?: string | null
          requested_by: string
          status?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          field?: string
          id?: string
          machine_id?: string
          new_value?: string
          old_value?: string | null
          reason?: string | null
          requested_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_machine_changes_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "care_machines"
            referencedColumns: ["id"]
          },
        ]
      }
      care_machines: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          color: string | null
          created_at: string
          created_by: string | null
          delete_requested_at: string | null
          delete_requested_by: string | null
          events: Json
          id: string
          map_floor: string | null
          map_rotation: number
          map_x: number | null
          map_y: number | null
          move_requested_at: string | null
          move_requested_by: string | null
          notes: string | null
          photo_url: string | null
          product_id: string
          proposed_map_floor: string | null
          proposed_map_rotation: number | null
          proposed_map_x: number | null
          proposed_map_y: number | null
          seq_number: number | null
          serial_number: string | null
          status: Database["public"]["Enums"]["care_machine_status"]
          tem_engraxamento: boolean | null
          unit_id: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          delete_requested_at?: string | null
          delete_requested_by?: string | null
          events?: Json
          id?: string
          map_floor?: string | null
          map_rotation?: number
          map_x?: number | null
          map_y?: number | null
          move_requested_at?: string | null
          move_requested_by?: string | null
          notes?: string | null
          photo_url?: string | null
          product_id: string
          proposed_map_floor?: string | null
          proposed_map_rotation?: number | null
          proposed_map_x?: number | null
          proposed_map_y?: number | null
          seq_number?: number | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["care_machine_status"]
          tem_engraxamento?: boolean | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          delete_requested_at?: string | null
          delete_requested_by?: string | null
          events?: Json
          id?: string
          map_floor?: string | null
          map_rotation?: number
          map_x?: number | null
          map_y?: number | null
          move_requested_at?: string | null
          move_requested_by?: string | null
          notes?: string | null
          photo_url?: string | null
          product_id?: string
          proposed_map_floor?: string | null
          proposed_map_rotation?: number | null
          proposed_map_x?: number | null
          proposed_map_y?: number | null
          seq_number?: number | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["care_machine_status"]
          tem_engraxamento?: boolean | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_machines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "care_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_machines_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_maintenance_events: {
        Row: {
          antecipada: boolean
          client_event_id: string | null
          completion_method: string
          created_at: string
          done_at: string
          done_by: string | null
          id: string
          machine_id: string
          notes: string | null
          photo_url: string | null
          rule_key: string
          station_label: string | null
          verified_by_qr: boolean
        }
        Insert: {
          antecipada?: boolean
          client_event_id?: string | null
          completion_method?: string
          created_at?: string
          done_at?: string
          done_by?: string | null
          id?: string
          machine_id: string
          notes?: string | null
          photo_url?: string | null
          rule_key: string
          station_label?: string | null
          verified_by_qr?: boolean
        }
        Update: {
          antecipada?: boolean
          client_event_id?: string | null
          completion_method?: string
          created_at?: string
          done_at?: string
          done_by?: string | null
          id?: string
          machine_id?: string
          notes?: string | null
          photo_url?: string | null
          rule_key?: string
          station_label?: string | null
          verified_by_qr?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "care_maintenance_events_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "care_machines"
            referencedColumns: ["id"]
          },
        ]
      }
      care_maintenance_return_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          return_id: string
        }
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          return_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          return_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_maintenance_return_comments_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "care_maintenance_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      care_maintenance_returns: {
        Row: {
          canceled_at: string | null
          canceled_by: string | null
          created_at: string
          created_by: string
          event_id: string
          id: string
          machine_id: string
          photo_url: string | null
          reason: string
          rule_key: string
        }
        Insert: {
          canceled_at?: string | null
          canceled_by?: string | null
          created_at?: string
          created_by?: string
          event_id: string
          id?: string
          machine_id: string
          photo_url?: string | null
          reason: string
          rule_key: string
        }
        Update: {
          canceled_at?: string | null
          canceled_by?: string | null
          created_at?: string
          created_by?: string
          event_id?: string
          id?: string
          machine_id?: string
          photo_url?: string | null
          reason?: string
          rule_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_maintenance_returns_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "care_maintenance_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_maintenance_returns_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "care_machines"
            referencedColumns: ["id"]
          },
        ]
      }
      care_maintenance_rule_changes: {
        Row: {
          changed_at: string
          changed_by: string
          id: string
          new_aviso_days: number | null
          new_ideal_days: number | null
          new_limite_days: number | null
          new_material: string | null
          old_aviso_days: number | null
          old_ideal_days: number | null
          old_limite_days: number | null
          old_material: string | null
          reason: string
          rule_id: string
          rule_key: string
          rule_nome: string | null
        }
        Insert: {
          changed_at?: string
          changed_by?: string
          id?: string
          new_aviso_days?: number | null
          new_ideal_days?: number | null
          new_limite_days?: number | null
          new_material?: string | null
          old_aviso_days?: number | null
          old_ideal_days?: number | null
          old_limite_days?: number | null
          old_material?: string | null
          reason: string
          rule_id: string
          rule_key: string
          rule_nome?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string
          id?: string
          new_aviso_days?: number | null
          new_ideal_days?: number | null
          new_limite_days?: number | null
          new_material?: string | null
          old_aviso_days?: number | null
          old_ideal_days?: number | null
          old_limite_days?: number | null
          old_material?: string | null
          reason?: string
          rule_id?: string
          rule_key?: string
          rule_nome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "care_maintenance_rule_changes_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "care_maintenance_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      care_maintenance_rule_proposals: {
        Row: {
          cur_aviso_days: number | null
          cur_ideal_days: number | null
          cur_limite_days: number | null
          cur_material: string | null
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          proposed_at: string
          proposed_aviso_days: number
          proposed_by: string
          proposed_ideal_days: number
          proposed_limite_days: number
          proposed_material: string | null
          reason: string
          rule_id: string
          rule_key: string
          rule_nome: string | null
          status: string
        }
        Insert: {
          cur_aviso_days?: number | null
          cur_ideal_days?: number | null
          cur_limite_days?: number | null
          cur_material?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          proposed_at?: string
          proposed_aviso_days?: number
          proposed_by?: string
          proposed_ideal_days: number
          proposed_limite_days: number
          proposed_material?: string | null
          reason: string
          rule_id: string
          rule_key: string
          rule_nome?: string | null
          status?: string
        }
        Update: {
          cur_aviso_days?: number | null
          cur_ideal_days?: number | null
          cur_limite_days?: number | null
          cur_material?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          proposed_at?: string
          proposed_aviso_days?: number
          proposed_by?: string
          proposed_ideal_days?: number
          proposed_limite_days?: number
          proposed_material?: string | null
          reason?: string
          rule_id?: string
          rule_key?: string
          rule_nome?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_maintenance_rule_proposals_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "care_maintenance_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      care_maintenance_rules: {
        Row: {
          aviso_days: number
          checklist: Json | null
          created_at: string
          id: string
          ideal_days: number
          key: string
          limite_days: number
          material: string | null
          nome: string
        }
        Insert: {
          aviso_days?: number
          checklist?: Json | null
          created_at?: string
          id?: string
          ideal_days: number
          key: string
          limite_days: number
          material?: string | null
          nome: string
        }
        Update: {
          aviso_days?: number
          checklist?: Json | null
          created_at?: string
          id?: string
          ideal_days?: number
          key?: string
          limite_days?: number
          material?: string | null
          nome?: string
        }
        Relationships: []
      }
      care_models: {
        Row: {
          brand_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          brand_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_models_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "care_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      care_muscle_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          parent_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_muscle_groups_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "care_muscle_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      care_notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link_machine_id: string | null
          link_occurrence_id: string | null
          read_at: string | null
          title: string
          type: string
          unit_id: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link_machine_id?: string | null
          link_occurrence_id?: string | null
          read_at?: string | null
          title: string
          type: string
          unit_id?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link_machine_id?: string | null
          link_occurrence_id?: string | null
          read_at?: string | null
          title?: string
          type?: string
          unit_id?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      care_occurrence_audit: {
        Row: {
          deleted_at: string
          deleted_by: string
          id: string
          machine_id: string
          mode: string
          occurrence_opened_at: string | null
          unit_id: string | null
        }
        Insert: {
          deleted_at?: string
          deleted_by: string
          id?: string
          machine_id: string
          mode: string
          occurrence_opened_at?: string | null
          unit_id?: string | null
        }
        Update: {
          deleted_at?: string
          deleted_by?: string
          id?: string
          machine_id?: string
          mode?: string
          occurrence_opened_at?: string | null
          unit_id?: string | null
        }
        Relationships: []
      }
      care_occurrences: {
        Row: {
          assessment_photos: string[] | null
          assumed_at: string | null
          assumed_by: string | null
          client_report_id: string | null
          created_at: string
          delete_finalize_at: string | null
          delete_mode: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          events: Json
          execution_started_at: string | null
          id: string
          interdiction_at: string | null
          interdiction_by: string | null
          interdiction_status: string | null
          machine_id: string
          part_assumed_at: string | null
          part_assumed_by: string | null
          part_purchase_mode: string | null
          part_purchase_notes: string | null
          part_purchase_photos: string[] | null
          part_purchase_supplier: string | null
          part_purchase_value: number | null
          part_purchased_at: string | null
          part_received_at: string | null
          part_request: string | null
          part_request_photos: string[] | null
          part_status: string | null
          photo_url: string | null
          reported_by: string
          resolution_cost: number | null
          resolution_notes: string | null
          resolution_photos: string[] | null
          resolved_at: string | null
          resolved_by: string | null
          station_label: string | null
          status: string
          symptom_checks: Json | null
          symptoms: string[]
          usage_answer: string
        }
        Insert: {
          assessment_photos?: string[] | null
          assumed_at?: string | null
          assumed_by?: string | null
          client_report_id?: string | null
          created_at?: string
          delete_finalize_at?: string | null
          delete_mode?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          events?: Json
          execution_started_at?: string | null
          id?: string
          interdiction_at?: string | null
          interdiction_by?: string | null
          interdiction_status?: string | null
          machine_id: string
          part_assumed_at?: string | null
          part_assumed_by?: string | null
          part_purchase_mode?: string | null
          part_purchase_notes?: string | null
          part_purchase_photos?: string[] | null
          part_purchase_supplier?: string | null
          part_purchase_value?: number | null
          part_purchased_at?: string | null
          part_received_at?: string | null
          part_request?: string | null
          part_request_photos?: string[] | null
          part_status?: string | null
          photo_url?: string | null
          reported_by: string
          resolution_cost?: number | null
          resolution_notes?: string | null
          resolution_photos?: string[] | null
          resolved_at?: string | null
          resolved_by?: string | null
          station_label?: string | null
          status?: string
          symptom_checks?: Json | null
          symptoms?: string[]
          usage_answer: string
        }
        Update: {
          assessment_photos?: string[] | null
          assumed_at?: string | null
          assumed_by?: string | null
          client_report_id?: string | null
          created_at?: string
          delete_finalize_at?: string | null
          delete_mode?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          events?: Json
          execution_started_at?: string | null
          id?: string
          interdiction_at?: string | null
          interdiction_by?: string | null
          interdiction_status?: string | null
          machine_id?: string
          part_assumed_at?: string | null
          part_assumed_by?: string | null
          part_purchase_mode?: string | null
          part_purchase_notes?: string | null
          part_purchase_photos?: string[] | null
          part_purchase_supplier?: string | null
          part_purchase_value?: number | null
          part_purchased_at?: string | null
          part_received_at?: string | null
          part_request?: string | null
          part_request_photos?: string[] | null
          part_status?: string | null
          photo_url?: string | null
          reported_by?: string
          resolution_cost?: number | null
          resolution_notes?: string | null
          resolution_photos?: string[] | null
          resolved_at?: string | null
          resolved_by?: string | null
          station_label?: string | null
          status?: string
          symptom_checks?: Json | null
          symptoms?: string[]
          usage_answer?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_occurrences_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "care_machines"
            referencedColumns: ["id"]
          },
        ]
      }
      care_phone_verifications: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          phone: string
          user_id: string
        }
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          phone: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          user_id?: string
        }
        Relationships: []
      }
      care_product_muscle_groups: {
        Row: {
          created_at: string
          muscle_group_id: string
          product_id: string
        }
        Insert: {
          created_at?: string
          muscle_group_id: string
          product_id: string
        }
        Update: {
          created_at?: string
          muscle_group_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_product_muscle_groups_muscle_group_id_fkey"
            columns: ["muscle_group_id"]
            isOneToOne: false
            referencedRelation: "care_muscle_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_product_muscle_groups_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "care_products"
            referencedColumns: ["id"]
          },
        ]
      }
      care_products: {
        Row: {
          approved_at: string | null
          brand_id: string | null
          cardio_tipo: string | null
          created_at: string
          created_by: string | null
          electric: boolean | null
          estacoes: number
          estacoes_labels: Json | null
          id: string
          height_cm: number | null
          model_3d_source: string | null
          model_3d_url: string | null
          is_conjugated: boolean
          label_name: string | null
          length_cm: number | null
          load_type: Database["public"]["Enums"]["care_load_type"] | null
          manufacturer_code: string | null
          manufacturer_url: string | null
          model_id: string | null
          name: string
          notes: string | null
          photo_url: string | null
          photo_url_origem: string | null
          proposed_at: string | null
          proposed_by: string | null
          secondary_name: string | null
          sector: Database["public"]["Enums"]["care_sector"]
          selection_system_id: string | null
          tem_engraxamento: boolean | null
          tem_guias: boolean | null
          updated_at: string
          voltage: Database["public"]["Enums"]["care_voltage"] | null
          width_cm: number | null
        }
        Insert: {
          approved_at?: string | null
          brand_id?: string | null
          cardio_tipo?: string | null
          created_at?: string
          created_by?: string | null
          electric?: boolean | null
          estacoes?: number
          estacoes_labels?: Json | null
          id?: string
          height_cm?: number | null
          model_3d_source?: string | null
          model_3d_url?: string | null
          is_conjugated?: boolean
          label_name?: string | null
          length_cm?: number | null
          load_type?: Database["public"]["Enums"]["care_load_type"] | null
          manufacturer_code?: string | null
          manufacturer_url?: string | null
          model_id?: string | null
          name: string
          notes?: string | null
          photo_url?: string | null
          photo_url_origem?: string | null
          proposed_at?: string | null
          proposed_by?: string | null
          secondary_name?: string | null
          sector: Database["public"]["Enums"]["care_sector"]
          selection_system_id?: string | null
          tem_engraxamento?: boolean | null
          tem_guias?: boolean | null
          updated_at?: string
          voltage?: Database["public"]["Enums"]["care_voltage"] | null
          width_cm?: number | null
        }
        Update: {
          approved_at?: string | null
          brand_id?: string | null
          cardio_tipo?: string | null
          created_at?: string
          created_by?: string | null
          electric?: boolean | null
          estacoes?: number
          estacoes_labels?: Json | null
          id?: string
          height_cm?: number | null
          model_3d_source?: string | null
          model_3d_url?: string | null
          is_conjugated?: boolean
          label_name?: string | null
          length_cm?: number | null
          load_type?: Database["public"]["Enums"]["care_load_type"] | null
          manufacturer_code?: string | null
          manufacturer_url?: string | null
          model_id?: string | null
          name?: string
          notes?: string | null
          photo_url?: string | null
          photo_url_origem?: string | null
          proposed_at?: string | null
          proposed_by?: string | null
          secondary_name?: string | null
          sector?: Database["public"]["Enums"]["care_sector"]
          selection_system_id?: string | null
          tem_engraxamento?: boolean | null
          tem_guias?: boolean | null
          updated_at?: string
          voltage?: Database["public"]["Enums"]["care_voltage"] | null
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "care_products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "care_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_products_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "care_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_products_selection_system_id_fkey"
            columns: ["selection_system_id"]
            isOneToOne: false
            referencedRelation: "care_selection_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      care_selection_systems: {
        Row: {
          created_at: string
          exclusive_brand_id: string | null
          id: string
          name: string
          parts_notes: string | null
          preventive_notes: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          exclusive_brand_id?: string | null
          id?: string
          name: string
          parts_notes?: string | null
          preventive_notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          exclusive_brand_id?: string | null
          id?: string
          name?: string
          parts_notes?: string | null
          preventive_notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_selection_systems_exclusive_brand_id_fkey"
            columns: ["exclusive_brand_id"]
            isOneToOne: false
            referencedRelation: "care_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      care_supply_requests: {
        Row: {
          assumed_at: string | null
          assumed_by: string | null
          created_at: string
          delivered_at: string | null
          delivered_confirmed_by: string | null
          id: string
          items: Json
          other_desc: string | null
          other_photo: string | null
          purchase_mode: string | null
          purchase_notes: string | null
          purchase_photos: string[] | null
          purchase_supplier: string | null
          purchase_value: number | null
          purchased_at: string | null
          requested_by: string
          status: string
          unit_id: string
        }
        Insert: {
          assumed_at?: string | null
          assumed_by?: string | null
          created_at?: string
          delivered_at?: string | null
          delivered_confirmed_by?: string | null
          id?: string
          items?: Json
          other_desc?: string | null
          other_photo?: string | null
          purchase_mode?: string | null
          purchase_notes?: string | null
          purchase_photos?: string[] | null
          purchase_supplier?: string | null
          purchase_value?: number | null
          purchased_at?: string | null
          requested_by: string
          status?: string
          unit_id: string
        }
        Update: {
          assumed_at?: string | null
          assumed_by?: string | null
          created_at?: string
          delivered_at?: string | null
          delivered_confirmed_by?: string | null
          id?: string
          items?: Json
          other_desc?: string | null
          other_photo?: string | null
          purchase_mode?: string | null
          purchase_notes?: string | null
          purchase_photos?: string[] | null
          purchase_supplier?: string | null
          purchase_value?: number | null
          purchased_at?: string | null
          requested_by?: string
          status?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_supply_requests_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_tecnico_agenda: {
        Row: {
          created_at: string
          id: string
          periodo: string
          unit_id: string
          updated_at: string
          user_id: string
          weekday: number
        }
        Insert: {
          created_at?: string
          id?: string
          periodo: string
          unit_id: string
          updated_at?: string
          user_id: string
          weekday: number
        }
        Update: {
          created_at?: string
          id?: string
          periodo?: string
          unit_id?: string
          updated_at?: string
          user_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "care_tecnico_agenda_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_tecnico_agenda_dia: {
        Row: {
          created_at: string
          created_by: string | null
          data: string
          hora_fim: string | null
          hora_inicio: string | null
          id: string
          periodo: string
          unit_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data: string
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          periodo: string
          unit_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: string
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          periodo?: string
          unit_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      care_unit_seq: {
        Row: {
          last_seq: number
          unit_id: string
        }
        Insert: {
          last_seq?: number
          unit_id: string
        }
        Update: {
          last_seq?: number
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_unit_seq_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: true
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_units: {
        Row: {
          code: string
          created_at: string
          floor_order: string[] | null
          id: string
          initialized_at: string | null
          name: string
          training_until: string | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          floor_order?: string[] | null
          id?: string
          initialized_at?: string | null
          name: string
          training_until?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          floor_order?: string[] | null
          id?: string
          initialized_at?: string | null
          name?: string
          training_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      care_user_roles: {
        Row: {
          area: string
          created_at: string
          created_by: string | null
          id: string
          role: Database["public"]["Enums"]["care_role"]
          unit_id: string | null
          user_id: string
        }
        Insert: {
          area?: string
          created_at?: string
          created_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["care_role"]
          unit_id?: string | null
          user_id: string
        }
        Update: {
          area?: string
          created_at?: string
          created_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["care_role"]
          unit_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_user_roles_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "care_units"
            referencedColumns: ["id"]
          },
        ]
      }
      care_wa_debug: {
        Row: {
          context: string | null
          created_at: string
          http_status: number | null
          id: string
          ok: boolean | null
          phone: string | null
          response: Json | null
        }
        Insert: {
          context?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          ok?: boolean | null
          phone?: string | null
          response?: Json | null
        }
        Update: {
          context?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          ok?: boolean | null
          phone?: string | null
          response?: Json | null
        }
        Relationships: []
      }
      care_wa_sent: {
        Row: {
          event_key: string
          id: string
          kind: string
          machine_id: string
          sent_at: string
          user_id: string
        }
        Insert: {
          event_key: string
          id?: string
          kind: string
          machine_id: string
          sent_at?: string
          user_id: string
        }
        Update: {
          event_key?: string
          id?: string
          kind?: string
          machine_id?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      congelamento_contratos: {
        Row: {
          congelamento_id: string
          created_at: string
          financiamento_id: string
          id: string
          unit_id: string
        }
        Insert: {
          congelamento_id: string
          created_at?: string
          financiamento_id: string
          id?: string
          unit_id: string
        }
        Update: {
          congelamento_id?: string
          created_at?: string
          financiamento_id?: string
          id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "congelamento_contratos_congelamento_id_fkey"
            columns: ["congelamento_id"]
            isOneToOne: false
            referencedRelation: "resultado_congelado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "congelamento_contratos_financiamento_id_fkey"
            columns: ["financiamento_id"]
            isOneToOne: false
            referencedRelation: "financiamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_rows: {
        Row: {
          active_until_month: number | null
          active_until_year: number | null
          anchor_row_id: string | null
          created_at: string
          created_by: string | null
          group_id: string
          id: string
          name: string
          sort_order: number
          source_extra_id: string | null
          unit_id: string
          updated_at: string
        }
        Insert: {
          active_until_month?: number | null
          active_until_year?: number | null
          anchor_row_id?: string | null
          created_at?: string
          created_by?: string | null
          group_id: string
          id?: string
          name: string
          sort_order?: number
          source_extra_id?: string | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          active_until_month?: number | null
          active_until_year?: number | null
          anchor_row_id?: string | null
          created_at?: string
          created_by?: string | null
          group_id?: string
          id?: string
          name?: string
          sort_order?: number
          source_extra_id?: string | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_rows_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      divida_congelada: {
        Row: {
          a_pagar_total: number | null
          amortizacao_mes: number | null
          ano: number
          banco: string | null
          congelado_em: string
          congelado_por: string | null
          cronograma_importado_em: string | null
          financiamento_id: string
          id: string
          juros_mes: number | null
          label: string | null
          mes: number
          nro_contrato: string | null
          origem: string
          parcela_mes: number | null
          parcelas_pagas: number | null
          parcelas_total: number | null
          saldo_devedor: number | null
          saldo_devedor_em: string | null
          taxa_am: number | null
          titular: string | null
          titular_cnpj: string | null
          unit_id: string
        }
        Insert: {
          a_pagar_total?: number | null
          amortizacao_mes?: number | null
          ano: number
          banco?: string | null
          congelado_em?: string
          congelado_por?: string | null
          cronograma_importado_em?: string | null
          financiamento_id: string
          id?: string
          juros_mes?: number | null
          label?: string | null
          mes: number
          nro_contrato?: string | null
          origem?: string
          parcela_mes?: number | null
          parcelas_pagas?: number | null
          parcelas_total?: number | null
          saldo_devedor?: number | null
          saldo_devedor_em?: string | null
          taxa_am?: number | null
          titular?: string | null
          titular_cnpj?: string | null
          unit_id: string
        }
        Update: {
          a_pagar_total?: number | null
          amortizacao_mes?: number | null
          ano?: number
          banco?: string | null
          congelado_em?: string
          congelado_por?: string | null
          cronograma_importado_em?: string | null
          financiamento_id?: string
          id?: string
          juros_mes?: number | null
          label?: string | null
          mes?: number
          nro_contrato?: string | null
          origem?: string
          parcela_mes?: number | null
          parcelas_pagas?: number | null
          parcelas_total?: number | null
          saldo_devedor?: number | null
          saldo_devedor_em?: string | null
          taxa_am?: number | null
          titular?: string | null
          titular_cnpj?: string | null
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "divida_congelada_financiamento_id_fkey"
            columns: ["financiamento_id"]
            isOneToOne: false
            referencedRelation: "financiamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      entidades_juridicas: {
        Row: {
          apelido: string | null
          ativo: boolean
          atualizado_em: string
          cnpj: string | null
          cor: string | null
          criada_em: string
          documento: string
          id: string
          logo: string | null
          nome: string
          razao_social: string | null
          site: string | null
        }
        Insert: {
          apelido?: string | null
          ativo?: boolean
          atualizado_em?: string
          cnpj?: string | null
          cor?: string | null
          criada_em?: string
          documento?: string
          id?: string
          logo?: string | null
          nome: string
          razao_social?: string | null
          site?: string | null
        }
        Update: {
          apelido?: string | null
          ativo?: boolean
          atualizado_em?: string
          cnpj?: string | null
          cor?: string | null
          criada_em?: string
          documento?: string
          id?: string
          logo?: string | null
          nome?: string
          razao_social?: string | null
          site?: string | null
        }
        Relationships: []
      }
      evo_checkin_dump: {
        Row: {
          aggregator: string | null
          checkin_branch_id: number | null
          checkin_date: string | null
          checkin_time: string | null
          dumped_at: string
          hash_dedupe: string
          id: number
          id_member: number | null
          id_prospect: number | null
          member_name: string | null
          origin_branch_id: number | null
          origin_branch_name: string | null
          product: string | null
          raw: Json | null
          status: string | null
          token_used: string | null
          unit_id: string
        }
        Insert: {
          aggregator?: string | null
          checkin_branch_id?: number | null
          checkin_date?: string | null
          checkin_time?: string | null
          dumped_at?: string
          hash_dedupe: string
          id?: never
          id_member?: number | null
          id_prospect?: number | null
          member_name?: string | null
          origin_branch_id?: number | null
          origin_branch_name?: string | null
          product?: string | null
          raw?: Json | null
          status?: string | null
          token_used?: string | null
          unit_id: string
        }
        Update: {
          aggregator?: string | null
          checkin_branch_id?: number | null
          checkin_date?: string | null
          checkin_time?: string | null
          dumped_at?: string
          hash_dedupe?: string
          id?: never
          id_member?: number | null
          id_prospect?: number | null
          member_name?: string | null
          origin_branch_id?: number | null
          origin_branch_name?: string | null
          product?: string | null
          raw?: Json | null
          status?: string | null
          token_used?: string | null
          unit_id?: string
        }
        Relationships: []
      }
      evo_credentials: {
        Row: {
          dns: string
          evo_branch_id: number | null
          secret_id: string
          unit_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          dns: string
          evo_branch_id?: number | null
          secret_id: string
          unit_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          dns?: string
          evo_branch_id?: number | null
          secret_id?: string
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evo_credentials_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: true
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      evo_dump_runs: {
        Row: {
          campo: string
          complete: boolean
          finished_at: string | null
          id: string
          items: number
          month: number
          next_skip: number | null
          requests: number
          started_at: string
          unit_id: string
          updated_by: string | null
          year: number
        }
        Insert: {
          campo: string
          complete?: boolean
          finished_at?: string | null
          id?: string
          items?: number
          month: number
          next_skip?: number | null
          requests?: number
          started_at?: string
          unit_id: string
          updated_by?: string | null
          year: number
        }
        Update: {
          campo?: string
          complete?: boolean
          finished_at?: string | null
          id?: string
          items?: number
          month?: number
          next_skip?: number | null
          requests?: number
          started_at?: string
          unit_id?: string
          updated_by?: string | null
          year?: number
        }
        Relationships: []
      }
      evo_deposit_dump: {
        Row: {
          amount: number | null
          amount_paid: number | null
          bank_account: string | null
          bank_account_id: number | null
          card_acquirer: string | null
          card_flag: string | null
          competence_date: string | null
          description: string | null
          due_date: string | null
          dumped_at: string
          fees: number | null
          id: number
          id_branch_member: number | null
          id_receivable: number | null
          id_sale: number | null
          installment_current: number | null
          installment_total: number | null
          payer_name: string | null
          payment_type: string | null
          pix_origin: string | null
          raw: Json | null
          receiving_date: string | null
          registration_date: string | null
          sale_date: string | null
          source: string | null
          status: string | null
          unit_id: string | null
        }
        Insert: {
          amount?: number | null
          amount_paid?: number | null
          bank_account?: string | null
          bank_account_id?: number | null
          card_acquirer?: string | null
          card_flag?: string | null
          competence_date?: string | null
          description?: string | null
          due_date?: string | null
          dumped_at?: string
          fees?: number | null
          id?: number
          id_branch_member?: number | null
          id_receivable?: number | null
          id_sale?: number | null
          installment_current?: number | null
          installment_total?: number | null
          payer_name?: string | null
          payment_type?: string | null
          pix_origin?: string | null
          raw?: Json | null
          receiving_date?: string | null
          registration_date?: string | null
          sale_date?: string | null
          source?: string | null
          status?: string | null
          unit_id?: string | null
        }
        Update: {
          amount?: number | null
          amount_paid?: number | null
          bank_account?: string | null
          bank_account_id?: number | null
          card_acquirer?: string | null
          card_flag?: string | null
          competence_date?: string | null
          description?: string | null
          due_date?: string | null
          dumped_at?: string
          fees?: number | null
          id?: number
          id_branch_member?: number | null
          id_receivable?: number | null
          id_sale?: number | null
          installment_current?: number | null
          installment_total?: number | null
          payer_name?: string | null
          payment_type?: string | null
          pix_origin?: string | null
          raw?: Json | null
          receiving_date?: string | null
          registration_date?: string | null
          sale_date?: string | null
          source?: string | null
          status?: string | null
          unit_id?: string | null
        }
        Relationships: []
      }
      evo_plano_dump: {
        Row: {
          descricao: string | null
          dias_periodo_promocional: number | null
          display_name: string | null
          duracao: number | null
          duracao_tipo: string | null
          hash_versao: string
          id: number
          id_branch: number | null
          id_membership: number
          inativo: boolean | null
          max_parcelas: number | null
          meses_periodo_promocional: number | null
          nome: string | null
          parcelas_periodo_promocional: number | null
          periodo_minimo: number | null
          primeiro_visto_em: string
          raw: Json | null
          tipo: string | null
          tipo_periodo_promocional: string | null
          ultimo_visto_em: string
          unit_id: string
          update_date: string | null
          valor: number | null
          valor_periodo_promocional: number | null
        }
        Insert: {
          descricao?: string | null
          dias_periodo_promocional?: number | null
          display_name?: string | null
          duracao?: number | null
          duracao_tipo?: string | null
          hash_versao: string
          id?: never
          id_branch?: number | null
          id_membership: number
          inativo?: boolean | null
          max_parcelas?: number | null
          meses_periodo_promocional?: number | null
          nome?: string | null
          parcelas_periodo_promocional?: number | null
          periodo_minimo?: number | null
          primeiro_visto_em?: string
          raw?: Json | null
          tipo?: string | null
          tipo_periodo_promocional?: string | null
          ultimo_visto_em?: string
          unit_id: string
          update_date?: string | null
          valor?: number | null
          valor_periodo_promocional?: number | null
        }
        Update: {
          descricao?: string | null
          dias_periodo_promocional?: number | null
          display_name?: string | null
          duracao?: number | null
          duracao_tipo?: string | null
          hash_versao?: string
          id?: never
          id_branch?: number | null
          id_membership?: number
          inativo?: boolean | null
          max_parcelas?: number | null
          meses_periodo_promocional?: number | null
          nome?: string | null
          parcelas_periodo_promocional?: number | null
          periodo_minimo?: number | null
          primeiro_visto_em?: string
          raw?: Json | null
          tipo?: string | null
          tipo_periodo_promocional?: string | null
          ultimo_visto_em?: string
          unit_id?: string
          update_date?: string | null
          valor?: number | null
          valor_periodo_promocional?: number | null
        }
        Relationships: []
      }
      evo_sales_dump: {
        Row: {
          amount: number | null
          amount_paid: number | null
          competence_date: string | null
          due_date: string | null
          dumped_at: string
          id: number
          id_branch_member: number | null
          id_receivable: number | null
          payer_name: string | null
          payer_type: string | null
          payment_type: string | null
          receiving_date: string | null
          registration_date: string | null
          sale_date: string | null
          status: string | null
          unit_id: string | null
        }
        Insert: {
          amount?: number | null
          amount_paid?: number | null
          competence_date?: string | null
          due_date?: string | null
          dumped_at?: string
          id?: number
          id_branch_member?: number | null
          id_receivable?: number | null
          payer_name?: string | null
          payer_type?: string | null
          payment_type?: string | null
          receiving_date?: string | null
          registration_date?: string | null
          sale_date?: string | null
          status?: string | null
          unit_id?: string | null
        }
        Update: {
          amount?: number | null
          amount_paid?: number | null
          competence_date?: string | null
          due_date?: string | null
          dumped_at?: string
          id?: number
          id_branch_member?: number | null
          id_receivable?: number | null
          payer_name?: string | null
          payer_type?: string | null
          payment_type?: string | null
          receiving_date?: string | null
          registration_date?: string | null
          sale_date?: string | null
          status?: string | null
          unit_id?: string | null
        }
        Relationships: []
      }
      evo_venda_dump: {
        Row: {
          dumped_at: string
          id: number
          id_branch: number | null
          id_commissioned_employee: number | null
          id_employee_sale: number | null
          id_member: number | null
          id_sale: number
          member_name: string | null
          name_commissioned_employee: string | null
          name_employee_sale: string | null
          raw: Json | null
          receivable_ids: number[] | null
          removal_date: string | null
          removed: boolean | null
          sale_date: string | null
          total_value: number | null
          unit_id: string
        }
        Insert: {
          dumped_at?: string
          id?: never
          id_branch?: number | null
          id_commissioned_employee?: number | null
          id_employee_sale?: number | null
          id_member?: number | null
          id_sale: number
          member_name?: string | null
          name_commissioned_employee?: string | null
          name_employee_sale?: string | null
          raw?: Json | null
          receivable_ids?: number[] | null
          removal_date?: string | null
          removed?: boolean | null
          sale_date?: string | null
          total_value?: number | null
          unit_id: string
        }
        Update: {
          dumped_at?: string
          id?: never
          id_branch?: number | null
          id_commissioned_employee?: number | null
          id_employee_sale?: number | null
          id_member?: number | null
          id_sale?: number
          member_name?: string | null
          name_commissioned_employee?: string | null
          name_employee_sale?: string | null
          raw?: Json | null
          receivable_ids?: number[] | null
          removal_date?: string | null
          removed?: boolean | null
          sale_date?: string | null
          total_value?: number | null
          unit_id?: string
        }
        Relationships: []
      }
      evo_venda_item_dump: {
        Row: {
          accounting_code: string | null
          corporate_discount: number | null
          description: string | null
          discount: number | null
          dumped_at: string
          id: number
          id_member_membership: number | null
          id_membership: number | null
          id_product: number | null
          id_sale: number
          id_service: number | null
          item: string | null
          item_value: number | null
          quantity: number | null
          raw: Json | null
          sale_value: number | null
          seq: number
          tax: number | null
          unit_id: string
          value_next_month: number | null
          voucher: string | null
        }
        Insert: {
          accounting_code?: string | null
          corporate_discount?: number | null
          description?: string | null
          discount?: number | null
          dumped_at?: string
          id?: never
          id_member_membership?: number | null
          id_membership?: number | null
          id_product?: number | null
          id_sale: number
          id_service?: number | null
          item?: string | null
          item_value?: number | null
          quantity?: number | null
          raw?: Json | null
          sale_value?: number | null
          seq: number
          tax?: number | null
          unit_id: string
          value_next_month?: number | null
          voucher?: string | null
        }
        Update: {
          accounting_code?: string | null
          corporate_discount?: number | null
          description?: string | null
          discount?: number | null
          dumped_at?: string
          id?: never
          id_member_membership?: number | null
          id_membership?: number | null
          id_product?: number | null
          id_sale?: number
          id_service?: number | null
          item?: string | null
          item_value?: number | null
          quantity?: number | null
          raw?: Json | null
          sale_value?: number | null
          seq?: number
          tax?: number | null
          unit_id?: string
          value_next_month?: number | null
          voucher?: string | null
        }
        Relationships: []
      }
      extras: {
        Row: {
          category: string | null
          created_at: string
          end_month: number | null
          end_year: number | null
          id: string
          imovel_id: string | null
          installments_total: number | null
          kind: string
          label: string
          meta: Json
          monthly_value: number
          notes: string | null
          row_id: string
          start_month: number
          start_year: number
          unit_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string
          end_month?: number | null
          end_year?: number | null
          id?: string
          imovel_id?: string | null
          installments_total?: number | null
          kind: string
          label: string
          meta?: Json
          monthly_value?: number
          notes?: string | null
          row_id: string
          start_month: number
          start_year: number
          unit_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          end_month?: number | null
          end_year?: number | null
          id?: string
          imovel_id?: string | null
          installments_total?: number | null
          kind?: string
          label?: string
          meta?: Json
          monthly_value?: number
          notes?: string | null
          row_id?: string
          start_month?: number
          start_year?: number
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "extras_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_emails: {
        Row: {
          anexo_nome: string | null
          ano: number | null
          assunto: string
          created_at: string
          destinatario_email: string
          entrega_em: string | null
          entrega_motivo: string | null
          enviado_por: string | null
          erro: string | null
          id: string
          mes: number | null
          resend_id: string | null
          status: string
          status_entrega: string | null
          tipo: string
          unit_id: string | null
          user_id: string | null
        }
        Insert: {
          anexo_nome?: string | null
          ano?: number | null
          assunto: string
          created_at?: string
          destinatario_email: string
          entrega_em?: string | null
          entrega_motivo?: string | null
          enviado_por?: string | null
          erro?: string | null
          id?: string
          mes?: number | null
          resend_id?: string | null
          status?: string
          status_entrega?: string | null
          tipo: string
          unit_id?: string | null
          user_id?: string | null
        }
        Update: {
          anexo_nome?: string | null
          ano?: number | null
          assunto?: string
          created_at?: string
          destinatario_email?: string
          entrega_em?: string | null
          entrega_motivo?: string | null
          enviado_por?: string | null
          erro?: string | null
          id?: string
          mes?: number | null
          resend_id?: string | null
          status?: string
          status_entrega?: string | null
          tipo?: string
          unit_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_emails_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_ia_perguntas: {
        Row: {
          alvo_falho: string | null
          argumentos: Json | null
          cache_key: string | null
          created_at: string
          dados_versao: string | null
          erro: string | null
          ferramenta: string | null
          id: string
          invariante: string | null
          modelo_escritor: string | null
          modelo_roteador: string | null
          ok: boolean
          pergunta: string
          resposta: Json | null
          tokens_cache: number | null
          tokens_entrada: number | null
          tokens_saida: number | null
          unit_id: string | null
          user_id: string
        }
        Insert: {
          alvo_falho?: string | null
          argumentos?: Json | null
          cache_key?: string | null
          created_at?: string
          dados_versao?: string | null
          erro?: string | null
          ferramenta?: string | null
          id?: string
          invariante?: string | null
          modelo_escritor?: string | null
          modelo_roteador?: string | null
          ok?: boolean
          pergunta: string
          resposta?: Json | null
          tokens_cache?: number | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          unit_id?: string | null
          user_id: string
        }
        Update: {
          alvo_falho?: string | null
          argumentos?: Json | null
          cache_key?: string | null
          created_at?: string
          dados_versao?: string | null
          erro?: string | null
          ferramenta?: string | null
          id?: string
          invariante?: string | null
          modelo_escritor?: string | null
          modelo_roteador?: string | null
          ok?: boolean
          pergunta?: string
          resposta?: Json | null
          tokens_cache?: number | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          unit_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      finance_ia_sinonimos: {
        Row: {
          alvo_id: string
          created_at: string
          criado_por: string | null
          id: string
          termo: string
        }
        Insert: {
          alvo_id: string
          created_at?: string
          criado_por?: string | null
          id?: string
          termo: string
        }
        Update: {
          alvo_id?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          termo?: string
        }
        Relationships: []
      }
      finance_notifications: {
        Row: {
          alvo_id: string | null
          alvo_tipo: string | null
          corpo: string | null
          criada_em: string
          id: string
          lida_em: string | null
          tipo: string
          titulo: string
          unit_id: string | null
          user_id: string
        }
        Insert: {
          alvo_id?: string | null
          alvo_tipo?: string | null
          corpo?: string | null
          criada_em?: string
          id?: string
          lida_em?: string | null
          tipo: string
          titulo: string
          unit_id?: string | null
          user_id: string
        }
        Update: {
          alvo_id?: string | null
          alvo_tipo?: string | null
          corpo?: string | null
          criada_em?: string
          id?: string
          lida_em?: string | null
          tipo?: string
          titulo?: string
          unit_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      financiamento_amortizacoes: {
        Row: {
          comprovante_url: string | null
          created_at: string
          created_by: string | null
          data_pagamento: string
          desconto_juros_obtido: number
          financiamento_id: string
          id: string
          lote_id: string | null
          modalidade: string
          notes: string | null
          parcela_ids: string[] | null
          parcelas_quitadas: number
          saldo_devedor_apos: number | null
          updated_at: string
          valor_pago: number
        }
        Insert: {
          comprovante_url?: string | null
          created_at?: string
          created_by?: string | null
          data_pagamento: string
          desconto_juros_obtido?: number
          financiamento_id: string
          id?: string
          lote_id?: string | null
          modalidade?: string
          notes?: string | null
          parcela_ids?: string[] | null
          parcelas_quitadas?: number
          saldo_devedor_apos?: number | null
          updated_at?: string
          valor_pago: number
        }
        Update: {
          comprovante_url?: string | null
          created_at?: string
          created_by?: string | null
          data_pagamento?: string
          desconto_juros_obtido?: number
          financiamento_id?: string
          id?: string
          lote_id?: string | null
          modalidade?: string
          notes?: string | null
          parcela_ids?: string[] | null
          parcelas_quitadas?: number
          saldo_devedor_apos?: number | null
          updated_at?: string
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "financiamento_amortizacoes_financiamento_id_fkey"
            columns: ["financiamento_id"]
            isOneToOne: false
            referencedRelation: "financiamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      financiamento_parcelas: {
        Row: {
          amortizacao: number
          created_at: string
          data_pagamento: string | null
          desconto_juros: number
          encargos_moratorios: number
          encargos_remuneratorios: number
          financiamento_id: string
          id: string
          nro: number
          saldo_atual: number
          status: string
          total_pago: number | null
          updated_at: string
          valor_parcela: number
          vencimento: string
        }
        Insert: {
          amortizacao?: number
          created_at?: string
          data_pagamento?: string | null
          desconto_juros?: number
          encargos_moratorios?: number
          encargos_remuneratorios?: number
          financiamento_id: string
          id?: string
          nro: number
          saldo_atual?: number
          status?: string
          total_pago?: number | null
          updated_at?: string
          valor_parcela: number
          vencimento: string
        }
        Update: {
          amortizacao?: number
          created_at?: string
          data_pagamento?: string | null
          desconto_juros?: number
          encargos_moratorios?: number
          encargos_remuneratorios?: number
          financiamento_id?: string
          id?: string
          nro?: number
          saldo_atual?: number
          status?: string
          total_pago?: number | null
          updated_at?: string
          valor_parcela?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "financiamento_parcelas_financiamento_id_fkey"
            columns: ["financiamento_id"]
            isOneToOne: false
            referencedRelation: "financiamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      financiamento_planos: {
        Row: {
          aportes: Json
          ativo: boolean
          created_at: string
          definido_por: string | null
          encerrado_em: string | null
          estrategia: string
          faixas: Json
          id: string
          modo: string
          reinvestir: boolean
          reinvestir_capitalizacao: boolean
          teto_mensal: number
          unit_id: string
          valor_mensal: number
        }
        Insert: {
          aportes?: Json
          ativo?: boolean
          created_at?: string
          definido_por?: string | null
          encerrado_em?: string | null
          estrategia?: string
          faixas?: Json
          id?: string
          modo?: string
          reinvestir?: boolean
          reinvestir_capitalizacao?: boolean
          teto_mensal?: number
          unit_id: string
          valor_mensal?: number
        }
        Update: {
          aportes?: Json
          ativo?: boolean
          created_at?: string
          definido_por?: string | null
          encerrado_em?: string | null
          estrategia?: string
          faixas?: Json
          id?: string
          modo?: string
          reinvestir?: boolean
          reinvestir_capitalizacao?: boolean
          teto_mensal?: number
          unit_id?: string
          valor_mensal?: number
        }
        Relationships: [
          {
            foreignKeyName: "financiamento_planos_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      financiamentos: {
        Row: {
          agencia: string | null
          banco: string
          capitalizacao_notas: string | null
          capitalizacao_valor: number
          cet_aa: number | null
          cet_am: number | null
          conta_debito: string | null
          created_at: string
          cronograma_importado_em: string | null
          data_contratacao: string | null
          data_liberacao: string | null
          data_ultimo_vencimento: string | null
          id: string
          juros_ajuste_carencia: number
          label: string | null
          modalidade: string | null
          mostrar_no_portal: boolean
          notes: string | null
          nro_contrato: string
          pdf_url: string | null
          prazo_meses: number
          premio_seguro: number
          saldo_devedor: number | null
          saldo_devedor_em: string | null
          status: string
          taxa_aa: number | null
          taxa_am: number | null
          titular: string
          titular_cnpj: string | null
          titular_entidade_id: string | null
          unit_id: string
          updated_at: string
          updated_by: string | null
          valor_financiado: number
          valor_iof: number
          valor_liberado: number
          valor_tac: number
        }
        Insert: {
          agencia?: string | null
          banco?: string
          capitalizacao_notas?: string | null
          capitalizacao_valor?: number
          cet_aa?: number | null
          cet_am?: number | null
          conta_debito?: string | null
          created_at?: string
          cronograma_importado_em?: string | null
          data_contratacao?: string | null
          data_liberacao?: string | null
          data_ultimo_vencimento?: string | null
          id?: string
          juros_ajuste_carencia?: number
          label?: string | null
          modalidade?: string | null
          mostrar_no_portal?: boolean
          notes?: string | null
          nro_contrato: string
          pdf_url?: string | null
          prazo_meses: number
          premio_seguro?: number
          saldo_devedor?: number | null
          saldo_devedor_em?: string | null
          status?: string
          taxa_aa?: number | null
          taxa_am?: number | null
          titular: string
          titular_cnpj?: string | null
          titular_entidade_id?: string | null
          unit_id: string
          updated_at?: string
          updated_by?: string | null
          valor_financiado: number
          valor_iof?: number
          valor_liberado: number
          valor_tac?: number
        }
        Update: {
          agencia?: string | null
          banco?: string
          capitalizacao_notas?: string | null
          capitalizacao_valor?: number
          cet_aa?: number | null
          cet_am?: number | null
          conta_debito?: string | null
          created_at?: string
          cronograma_importado_em?: string | null
          data_contratacao?: string | null
          data_liberacao?: string | null
          data_ultimo_vencimento?: string | null
          id?: string
          juros_ajuste_carencia?: number
          label?: string | null
          modalidade?: string | null
          mostrar_no_portal?: boolean
          notes?: string | null
          nro_contrato?: string
          pdf_url?: string | null
          prazo_meses?: number
          premio_seguro?: number
          saldo_devedor?: number | null
          saldo_devedor_em?: string | null
          status?: string
          taxa_aa?: number | null
          taxa_am?: number | null
          titular?: string
          titular_cnpj?: string | null
          titular_entidade_id?: string | null
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
          valor_financiado?: number
          valor_iof?: number
          valor_liberado?: number
          valor_tac?: number
        }
        Relationships: [
          {
            foreignKeyName: "financiamentos_titular_entidade_id_fkey"
            columns: ["titular_entidade_id"]
            isOneToOne: false
            referencedRelation: "entidades_juridicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financiamentos_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      lease_adjustments: {
        Row: {
          created_at: string
          created_by: string | null
          effective_month: number
          effective_year: number
          extra_id: string
          id: string
          new_value: number
          note: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_month: number
          effective_year: number
          extra_id: string
          id?: string
          new_value: number
          note?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_month?: number
          effective_year?: number
          extra_id?: string
          id?: string
          new_value?: number
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lease_adjustments_extra_id_fkey"
            columns: ["extra_id"]
            isOneToOne: false
            referencedRelation: "extras"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_campos: {
        Row: {
          campo: string
          conferido_em: string | null
          conferido_por: string | null
          confianca: string | null
          contrato_id: string
          documento_id: string | null
          extraido_em: string
          id: string
          modelo: string | null
          nao_encontrado: boolean
          observacao: string | null
          pagina: number | null
          trecho: string | null
          valor_confirmado: string | null
          valor_data: string | null
          valor_num: number | null
          valor_texto: string | null
        }
        Insert: {
          campo: string
          conferido_em?: string | null
          conferido_por?: string | null
          confianca?: string | null
          contrato_id: string
          documento_id?: string | null
          extraido_em?: string
          id?: string
          modelo?: string | null
          nao_encontrado?: boolean
          observacao?: string | null
          pagina?: number | null
          trecho?: string | null
          valor_confirmado?: string | null
          valor_data?: string | null
          valor_num?: number | null
          valor_texto?: string | null
        }
        Update: {
          campo?: string
          conferido_em?: string | null
          conferido_por?: string | null
          confianca?: string | null
          contrato_id?: string
          documento_id?: string | null
          extraido_em?: string
          id?: string
          modelo?: string | null
          nao_encontrado?: boolean
          observacao?: string | null
          pagina?: number | null
          trecho?: string | null
          valor_confirmado?: string | null
          valor_data?: string | null
          valor_num?: number | null
          valor_texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_campos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "legal_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_campos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "legal_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_contratos: {
        Row: {
          created_at: string
          created_by: string | null
          descricao: string | null
          extra_id: string | null
          extracao_erro: string | null
          extracao_fim: string | null
          extracao_inicio: string | null
          extracao_status: string
          faixas_aviso: string | null
          ficha: Json
          id: string
          identificador: string | null
          perfil: string | null
          subcategoria: string | null
          unidade_id: string | null
          posicao: string | null
          regime_definido_em: string | null
          regime_definido_por: string | null
          regime_pagamento: string | null
          status: string
          tipo: string | null
          titulo: string | null
          unit_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          extra_id?: string | null
          extracao_erro?: string | null
          extracao_fim?: string | null
          extracao_inicio?: string | null
          extracao_status?: string
          faixas_aviso?: string | null
          ficha?: Json
          id?: string
          identificador?: string | null
          perfil?: string | null
          subcategoria?: string | null
          unidade_id?: string | null
          posicao?: string | null
          regime_definido_em?: string | null
          regime_definido_por?: string | null
          regime_pagamento?: string | null
          status?: string
          tipo?: string | null
          titulo?: string | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          extra_id?: string | null
          extracao_erro?: string | null
          extracao_fim?: string | null
          extracao_inicio?: string | null
          extracao_status?: string
          faixas_aviso?: string | null
          ficha?: Json
          id?: string
          identificador?: string | null
          perfil?: string | null
          subcategoria?: string | null
          unidade_id?: string | null
          posicao?: string | null
          regime_definido_em?: string | null
          regime_definido_por?: string | null
          regime_pagamento?: string | null
          status?: string
          tipo?: string | null
          titulo?: string | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_contratos_extra_id_fkey"
            columns: ["extra_id"]
            isOneToOne: false
            referencedRelation: "extras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_contratos_unit_fk"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_correcoes: {
        Row: {
          alvo: string
          antes: Json
          aplicado_em: string
          aplicado_por: string
          contrato_id: string
          depois: Json
          desfeito_em: string | null
          desfeito_por: string | null
          extra_id: string | null
          extra_label: string
          id: string
          justificativa: Json
          unit_id: string
        }
        Insert: {
          alvo: string
          antes: Json
          aplicado_em?: string
          aplicado_por: string
          contrato_id: string
          depois: Json
          desfeito_em?: string | null
          desfeito_por?: string | null
          extra_id?: string | null
          extra_label: string
          id?: string
          justificativa: Json
          unit_id: string
        }
        Update: {
          alvo?: string
          antes?: Json
          aplicado_em?: string
          aplicado_por?: string
          contrato_id?: string
          depois?: Json
          desfeito_em?: string | null
          desfeito_por?: string | null
          extra_id?: string | null
          extra_label?: string
          id?: string
          justificativa?: Json
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_correcoes_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "legal_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_correcoes_extra_id_fkey"
            columns: ["extra_id"]
            isOneToOne: false
            referencedRelation: "extras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_correcoes_unit_fk"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_correcoes_pedidas: {
        Row: {
          alvo: string
          contrato_id: string
          correcao_id: string | null
          decidido_em: string | null
          decidido_por: string | null
          estado: string
          id: string
          motivo: string | null
          pedido_em: string
          pedido_por: string
          resumo: Json
          unit_id: string
        }
        Insert: {
          alvo: string
          contrato_id: string
          correcao_id?: string | null
          decidido_em?: string | null
          decidido_por?: string | null
          estado?: string
          id?: string
          motivo?: string | null
          pedido_em?: string
          pedido_por: string
          resumo: Json
          unit_id: string
        }
        Update: {
          alvo?: string
          contrato_id?: string
          correcao_id?: string | null
          decidido_em?: string | null
          decidido_por?: string | null
          estado?: string
          id?: string
          motivo?: string | null
          pedido_em?: string
          pedido_por?: string
          resumo?: Json
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_correcoes_pedidas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "legal_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_correcoes_pedidas_correcao_id_fkey"
            columns: ["correcao_id"]
            isOneToOne: false
            referencedRelation: "legal_correcoes"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_devolucoes: {
        Row: {
          devolvido_em: string
          devolvido_por: string
          documento_id: string
          id: string
          motivo: string
          resolvido_em: string | null
          resolvido_por: string | null
        }
        Insert: {
          devolvido_em?: string
          devolvido_por: string
          documento_id: string
          id?: string
          motivo: string
          resolvido_em?: string | null
          resolvido_por?: string | null
        }
        Update: {
          devolvido_em?: string
          devolvido_por?: string
          documento_id?: string
          id?: string
          motivo?: string
          resolvido_em?: string | null
          resolvido_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_devolucoes_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "legal_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_documentos: {
        Row: {
          categoria_sugerida: string | null
          categoria_sugerida_como: string | null
          categoria_sugerida_em: string | null
          categoria_sugerida_motivo: string | null
          caminho_pesquisavel: string | null
          leitor: string
          pesquisavel_bytes: number | null
          pesquisavel_em: string | null
          url_envio_pesquisavel: string | null
          bytes: number | null
          contrato_id: string
          created_at: string
          created_by: string | null
          data_documento: string | null
          data_em: string | null
          data_modelo: string | null
          data_pagina: number | null
          data_trecho: string | null
          id: string
          nome_arquivo: string
          ocr_erro: string | null
          ocr_fim: string | null
          ocr_heartbeat: string | null
          ocr_inicio: string | null
          ocr_status: string
          ordem: number
          paginas: number | null
          papel: string
          principal: boolean
          sha256: string | null
          storage_path: string
          url_expira_em: string | null
          url_leitura: string | null
        }
        Insert: {
          categoria_sugerida?: string | null
          categoria_sugerida_como?: string | null
          categoria_sugerida_em?: string | null
          categoria_sugerida_motivo?: string | null
          caminho_pesquisavel?: string | null
          leitor?: string
          pesquisavel_bytes?: number | null
          pesquisavel_em?: string | null
          url_envio_pesquisavel?: string | null
          bytes?: number | null
          contrato_id: string
          created_at?: string
          created_by?: string | null
          data_documento?: string | null
          data_em?: string | null
          data_modelo?: string | null
          data_pagina?: number | null
          data_trecho?: string | null
          id?: string
          nome_arquivo: string
          ocr_erro?: string | null
          ocr_fim?: string | null
          ocr_heartbeat?: string | null
          ocr_inicio?: string | null
          ocr_status?: string
          ordem?: number
          paginas?: number | null
          papel?: string
          principal?: boolean
          sha256?: string | null
          storage_path: string
          url_expira_em?: string | null
          url_leitura?: string | null
        }
        Update: {
          categoria_sugerida?: string | null
          categoria_sugerida_como?: string | null
          categoria_sugerida_em?: string | null
          categoria_sugerida_motivo?: string | null
          caminho_pesquisavel?: string | null
          leitor?: string
          pesquisavel_bytes?: number | null
          pesquisavel_em?: string | null
          url_envio_pesquisavel?: string | null
          bytes?: number | null
          contrato_id?: string
          created_at?: string
          created_by?: string | null
          data_documento?: string | null
          data_em?: string | null
          data_modelo?: string | null
          data_pagina?: number | null
          data_trecho?: string | null
          id?: string
          nome_arquivo?: string
          ocr_erro?: string | null
          ocr_fim?: string | null
          ocr_heartbeat?: string | null
          ocr_inicio?: string | null
          ocr_status?: string
          ordem?: number
          paginas?: number | null
          papel?: string
          principal?: boolean
          sha256?: string | null
          storage_path?: string
          url_expira_em?: string | null
          url_leitura?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_documentos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "legal_contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_faixas: {
        Row: {
          campo: string
          conferido_em: string | null
          conferido_por: string | null
          confianca: string | null
          contrato_id: string
          documento_id: string
          extraido_em: string
          id: string
          mes_ordinal: number | null
          modelo: string | null
          observacao: string | null
          ordem: number
          pagina: number
          referencia_ano: number | null
          referencia_mes: number | null
          trecho: string
          valor: number
          valor_confirmado: number | null
          vencimento: string | null
        }
        Insert: {
          campo?: string
          conferido_em?: string | null
          conferido_por?: string | null
          confianca?: string | null
          contrato_id: string
          documento_id: string
          extraido_em?: string
          id?: string
          mes_ordinal?: number | null
          modelo?: string | null
          observacao?: string | null
          ordem: number
          pagina: number
          referencia_ano?: number | null
          referencia_mes?: number | null
          trecho: string
          valor: number
          valor_confirmado?: number | null
          vencimento?: string | null
        }
        Update: {
          campo?: string
          conferido_em?: string | null
          conferido_por?: string | null
          confianca?: string | null
          contrato_id?: string
          documento_id?: string
          extraido_em?: string
          id?: string
          mes_ordinal?: number | null
          modelo?: string | null
          observacao?: string | null
          ordem?: number
          pagina?: number
          referencia_ano?: number | null
          referencia_mes?: number | null
          trecho?: string
          valor?: number
          valor_confirmado?: number | null
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_faixas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "legal_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_faixas_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "legal_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_gabaritos: {
        Row: {
          ativo: boolean
          campo: string
          max_num: number | null
          min_num: number | null
          o_que_procurar: string
          obrigatorio: boolean
          ordem: number
          perfil: string
          rotulo: string
          tipo: string
        }
        Insert: {
          ativo?: boolean
          campo: string
          max_num?: number | null
          min_num?: number | null
          o_que_procurar: string
          obrigatorio?: boolean
          ordem: number
          perfil: string
          rotulo: string
          tipo: string
        }
        Update: {
          ativo?: boolean
          campo?: string
          max_num?: number | null
          min_num?: number | null
          o_que_procurar?: string
          obrigatorio?: boolean
          ordem?: number
          perfil?: string
          rotulo?: string
          tipo?: string
        }
        Relationships: []
      }
      legal_ia_uso: {
        Row: {
          caracteres: number | null
          contrato_id: string | null
          criado_em: string
          documentos: number | null
          duracao_ms: number | null
          erro: string | null
          etapa: string
          id: string
          modelo: string
          ok: boolean
          paginas: number | null
          tokens_cache_escrita: number | null
          tokens_cache_leitura: number | null
          tokens_entrada: number | null
          tokens_saida: number | null
        }
        Insert: {
          caracteres?: number | null
          contrato_id?: string | null
          criado_em?: string
          documentos?: number | null
          duracao_ms?: number | null
          erro?: string | null
          etapa: string
          id?: string
          modelo: string
          ok: boolean
          paginas?: number | null
          tokens_cache_escrita?: number | null
          tokens_cache_leitura?: number | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
        }
        Update: {
          caracteres?: number | null
          contrato_id?: string | null
          criado_em?: string
          documentos?: number | null
          duracao_ms?: number | null
          erro?: string | null
          etapa?: string
          id?: string
          modelo?: string
          ok?: boolean
          paginas?: number | null
          tokens_cache_escrita?: number | null
          tokens_cache_leitura?: number | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_ia_uso_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "legal_contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_invites: {
        Row: {
          aceito_em: string | null
          aceito_por: string | null
          cancelado_em: string | null
          cancelado_por: string | null
          convidado_por: string
          criado_em: string
          display_name: string | null
          email: string
          id: string
          motivo: string | null
          role: Database["public"]["Enums"]["legal_role"]
          status: string
          unit_id: string | null
          unit_ids: string[]
        }
        Insert: {
          aceito_em?: string | null
          aceito_por?: string | null
          cancelado_em?: string | null
          cancelado_por?: string | null
          convidado_por: string
          criado_em?: string
          display_name?: string | null
          email: string
          id?: string
          motivo?: string | null
          role: Database["public"]["Enums"]["legal_role"]
          status?: string
          unit_id?: string | null
          unit_ids?: string[]
        }
        Update: {
          aceito_em?: string | null
          aceito_por?: string | null
          cancelado_em?: string | null
          cancelado_por?: string | null
          convidado_por?: string
          criado_em?: string
          display_name?: string | null
          email?: string
          id?: string
          motivo?: string | null
          role?: Database["public"]["Enums"]["legal_role"]
          status?: string
          unit_id?: string | null
          unit_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "legal_invites_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_notificacoes: {
        Row: {
          alvo_id: string | null
          alvo_tipo: string | null
          corpo: string | null
          criada_em: string
          id: string
          lida_em: string | null
          tipo: string
          titulo: string
          unit_id: string | null
          user_id: string
        }
        Insert: {
          alvo_id?: string | null
          alvo_tipo?: string | null
          corpo?: string | null
          criada_em?: string
          id?: string
          lida_em?: string | null
          tipo: string
          titulo: string
          unit_id?: string | null
          user_id: string
        }
        Update: {
          alvo_id?: string | null
          alvo_tipo?: string | null
          corpo?: string | null
          criada_em?: string
          id?: string
          lida_em?: string | null
          tipo?: string
          titulo?: string
          unit_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      legal_paginas: {
        Row: {
          busca: unknown | null
          nota_media: number | null
          origem: string | null
          palavras: Json | null
          segunda_leitura: Json | null
          suspeitas: Json
          tratamento: string | null
          caracteres: number
          created_at: string
          documento_id: string
          id: string
          pagina: number
          texto: string
        }
        Insert: {
          nota_media?: number | null
          origem?: string | null
          palavras?: Json | null
          segunda_leitura?: Json | null
          suspeitas?: Json
          tratamento?: string | null
          caracteres?: number
          created_at?: string
          documento_id: string
          id?: string
          pagina: number
          texto?: string
        }
        Update: {
          nota_media?: number | null
          origem?: string | null
          palavras?: Json | null
          segunda_leitura?: Json | null
          suspeitas?: Json
          tratamento?: string | null
          caracteres?: number
          created_at?: string
          documento_id?: string
          id?: string
          pagina?: number
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_paginas_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "legal_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_perfis: {
        Row: {
          ativo: boolean
          avisos: string | null
          perfil: string
          preambulo: string
          regra_cadeia: string
          regra_data: string
          usa_faixas: boolean
        }
        Insert: {
          ativo?: boolean
          avisos?: string | null
          perfil: string
          preambulo: string
          regra_cadeia: string
          regra_data: string
          usa_faixas?: boolean
        }
        Update: {
          ativo?: boolean
          avisos?: string | null
          perfil?: string
          preambulo?: string
          regra_cadeia?: string
          regra_data?: string
          usa_faixas?: boolean
        }
        Relationships: []
      }
      legal_user_roles: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          role: Database["public"]["Enums"]["legal_role"]
          unit_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["legal_role"]
          unit_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["legal_role"]
          unit_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_user_roles_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_entries: {
        Row: {
          ajuste_motivo: string | null
          id: string
          month: number
          origem: string | null
          origem_ref: string | null
          row_id: string
          unit_id: string
          updated_at: string
          updated_by: string | null
          valor_origem: number | null
          value: number
          year: number
        }
        Insert: {
          ajuste_motivo?: string | null
          id?: string
          month: number
          origem?: string | null
          origem_ref?: string | null
          row_id: string
          unit_id: string
          updated_at?: string
          updated_by?: string | null
          valor_origem?: number | null
          value?: number
          year: number
        }
        Update: {
          ajuste_motivo?: string | null
          id?: string
          month?: number
          origem?: string | null
          origem_ref?: string | null
          row_id?: string
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
          valor_origem?: number | null
          value?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "monthly_entries_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          created_at: string
          denial_reason: string | null
          display_name: string | null
          email: string | null
          finance_email_mensal: boolean
          gender: string | null
          id: string
          onboarded: boolean
          onboarded_at: string | null
          origem: string | null
          phone: string | null
          phone_verified_at: string | null
          requested_role: Database["public"]["Enums"]["app_role"] | null
          status: Database["public"]["Enums"]["account_status"]
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          created_at?: string
          denial_reason?: string | null
          display_name?: string | null
          email?: string | null
          finance_email_mensal?: boolean
          gender?: string | null
          id: string
          onboarded?: boolean
          onboarded_at?: string | null
          origem?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          requested_role?: Database["public"]["Enums"]["app_role"] | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          created_at?: string
          denial_reason?: string | null
          display_name?: string | null
          email?: string | null
          finance_email_mensal?: boolean
          gender?: string | null
          id?: string
          onboarded?: boolean
          onboarded_at?: string | null
          origem?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          requested_role?: Database["public"]["Enums"]["app_role"] | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Relationships: []
      }
      proj_equipamentos: {
        Row: {
          care_product_id: string | null
          codigo: string | null
          comprimento_cm: number
          created_at: string
          grupos: string[]
          id: string
          largura_cm: number
          linha: string | null
          marca: string
          nome: string
          setor: string
          user_id: string
        }
        Insert: {
          care_product_id?: string | null
          codigo?: string | null
          comprimento_cm: number
          created_at?: string
          grupos?: string[]
          id?: string
          largura_cm: number
          linha?: string | null
          marca: string
          nome: string
          setor: string
          user_id?: string
        }
        Update: {
          care_product_id?: string | null
          codigo?: string | null
          comprimento_cm?: number
          created_at?: string
          grupos?: string[]
          id?: string
          largura_cm?: number
          linha?: string | null
          marca?: string
          nome?: string
          setor?: string
          user_id?: string
        }
        Relationships: []
      }
      proj_layouts: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          created_by: string | null
          id: string
          itens: Json
          nome: string
          projeto: string
          status: string
          updated_at: string
          updated_by: string | null
          versao: string
        }
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          itens?: Json
          nome: string
          projeto: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          versao: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          itens?: Json
          nome?: string
          projeto?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          versao?: string
        }
        Relationships: []
      }
      proj_projetos: {
        Row: {
          created_at: string
          data: Json
          ferramenta: string
          id: string
          nome: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          data?: Json
          ferramenta?: string
          id?: string
          nome: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data?: Json
          ferramenta?: string
          id?: string
          nome?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rescisao_itens: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          month: number
          nome: string
          row_id: string
          unit_id: string
          updated_at: string
          valor: number
          year: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          month: number
          nome?: string
          row_id?: string
          unit_id: string
          updated_at?: string
          valor?: number
          year: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          month?: number
          nome?: string
          row_id?: string
          unit_id?: string
          updated_at?: string
          valor?: number
          year?: number
        }
        Relationships: []
      }
      resultado_congelado: {
        Row: {
          ano: number
          ativo: boolean
          created_at: string
          created_by: string | null
          destino: string | null
          destino_escopo: string | null
          fechado: boolean
          id: string
          mes: number
          observacao: string | null
          observacao_auto: boolean
          resultado_manual: boolean
          resultado_valor: number | null
          receita_bruta: number | null
          receita_liquida: number | null
          despesa_total: number | null
          resultado: number | null
          recebimentos: number | null
          pagamentos: number | null
          caixa_gerado: number | null
          saldo_fechamento: number | null
          reserva: number | null
          distribuivel: number | null
          snapshot_em: string | null
          unit_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          ano: number
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          destino?: string | null
          destino_escopo?: string | null
          fechado?: boolean
          id?: string
          mes: number
          observacao?: string | null
          observacao_auto?: boolean
          resultado_manual?: boolean
          resultado_valor?: number | null
          receita_bruta?: number | null
          receita_liquida?: number | null
          despesa_total?: number | null
          resultado?: number | null
          recebimentos?: number | null
          pagamentos?: number | null
          caixa_gerado?: number | null
          saldo_fechamento?: number | null
          reserva?: number | null
          distribuivel?: number | null
          snapshot_em?: string | null
          unit_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          ano?: number
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          destino?: string | null
          destino_escopo?: string | null
          fechado?: boolean
          id?: string
          mes?: number
          observacao?: string | null
          observacao_auto?: boolean
          resultado_manual?: boolean
          resultado_valor?: number | null
          receita_bruta?: number | null
          receita_liquida?: number | null
          despesa_total?: number | null
          resultado?: number | null
          recebimentos?: number | null
          pagamentos?: number | null
          caixa_gerado?: number | null
          saldo_fechamento?: number | null
          reserva?: number | null
          distribuivel?: number | null
          snapshot_em?: string | null
          unit_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resultado_congelado_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resultado_congelado_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      row_order: {
        Row: {
          group_id: string
          row_id: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          group_id: string
          row_id: string
          sort_order: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          group_id?: string
          row_id?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      units: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          color: string
          created_at?: string
          id: string
          name: string
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_units: {
        Row: {
          cota_espelha_de: string | null
          created_at: string
          created_by: string | null
          id: string
          participation_pct: number
          unit_id: string
          user_id: string
        }
        Insert: {
          cota_espelha_de?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          participation_pct?: number
          unit_id: string
          user_id: string
        }
        Update: {
          cota_espelha_de?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          participation_pct?: number
          unit_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_units_cota_espelha_de_fkey"
            columns: ["cota_espelha_de"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      legal_paginas_contagem: {
        Row: {
          documento_id: string | null
          paginas: number | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_paginas_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "legal_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      legal_buscar: {
        Args: { _limite?: number; _q: string }
        Returns: {
          contrato_id: string
          documento_id: string
          nome_arquivo: string
          pagina: number
          relevancia: number
          trecho: string
        }[]
      }
      _slugify_unit: { Args: { _name: string }; Returns: string }
      admin_create_unit: {
        Args: { _color: string; _name: string }
        Returns: {
          color: string
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        SetofOptions: {
          from: "*"
          to: "units"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_delete_unit: { Args: { _id: string }; Returns: undefined }
      admin_quem_tem_senha: {
        Args: never
        Returns: {
          tem_senha: boolean
          user_id: string
        }[]
      }
      admin_update_unit: {
        Args: { _color: string; _id: string; _name: string }
        Returns: {
          color: string
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        SetofOptions: {
          from: "*"
          to: "units"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_update_user_profile: {
        Args: { _display_name: string; _gender: string; target: string }
        Returns: undefined
      }
      admin_user_modules: {
        Args: never
        Returns: {
          has_care: boolean
          has_finance: boolean
          user_id: string
        }[]
      }
      approve_user: {
        Args: { _role: Database["public"]["Enums"]["app_role"]; target: string }
        Returns: undefined
      }
      approve_user_with_units:
        | {
            Args: {
              _role: Database["public"]["Enums"]["app_role"]
              _unit_ids: string[]
              target: string
            }
            Returns: undefined
          }
        | {
            Args: {
              _pcts?: number[]
              _role: Database["public"]["Enums"]["app_role"]
              _unit_ids: string[]
              target: string
            }
            Returns: undefined
          }
      banco_conciliado_detalhe: {
        Args: { _ano: number; _mes: number; _row_id: string; _unit_id: string }
        Returns: {
          complemento: string
          conciliacao_id: string
          data_lancamento: string
          destino: string
          historico: string
          label: string
          lote_id: string
          transacao_id: string
          valor: number
        }[]
      }
      banco_conciliado_por_linha: {
        Args: { _ano: number; _mes: number; _unit_id: string }
        Returns: {
          label: string
          lancamentos: number
          row_id: string
          substitui: boolean
          valor: number
        }[]
      }
      banco_conciliar: {
        Args: {
          _competencia_ano?: number
          _competencia_mes?: number
          _destino: string
          _label: string
          _lote_id?: string
          _notas?: string
          _row_id: string
          _substitui_fixa: boolean
          _transacao_id: string
          _valor: number
        }
        Returns: string
      }
      banco_conciliar_lote: {
        Args: { _itens: Json; _lote_id?: string }
        Returns: {
          gravados: number
          lote_id: string
        }[]
      }
      banco_conexao_credenciais_gravar: {
        Args: {
          _cert_env?: string
          _client_id?: string
          _client_secret?: string
          _conexao_id: string
        }
        Returns: undefined
      }
      banco_desfazer_lote: { Args: { _lote_id: string }; Returns: number }
      banco_hash_dedupe: {
        Args: {
          _cd: string
          _complemento: string
          _data: string
          _documento: string
          _historico: string
          _ocorrencia: number
          _valor: number
        }
        Returns: string
      }
      banco_ingerir: {
        Args: { _conta_id: string; _linhas: Json; _origem: string }
        Returns: {
          novas: number
          repetidas: number
        }[]
      }
      banco_meses_carregados: {
        Args: { _conta_id: string }
        Returns: {
          linhas: number
          mes: string
          primeira: string
          ultima: string
        }[]
      }
      banco_pedido_criar: {
        Args: { _ate: string; _conta_id: string; _de: string }
        Returns: string
      }
      banco_pedido_expirar: { Args: never; Returns: number }
      banco_pedido_fechar: {
        Args: {
          _erro?: string
          _execucao_id?: string
          _id: string
          _status: string
        }
        Returns: undefined
      }
      banco_pedido_pegar: {
        Args: never
        Returns: {
          conta_id: string
          id: string
          janela_ate: string
          janela_de: string
        }[]
      }
      banco_pendentes: {
        Args: { _ate: string; _conta_id: string; _de: string }
        Returns: {
          alocado: number
          complemento: string
          credito_debito: string
          data_lancamento: string
          documento: string
          historico: string
          id: string
          resta: number
          valor: number
        }[]
      }
      banco_pendentes_contagem: {
        Args: { _conta_id?: string }
        Returns: number
      }
      banco_saldo_ingerir: {
        Args: {
          _aplicado?: number
          _bloqueado?: number
          _bruto: Json
          _conta_id: string
          _data: string
          _disponivel?: number
        }
        Returns: undefined
      }
      banco_worker_autorizado: { Args: never; Returns: boolean }
      banco_worker_certificado: {
        Args: { _conexao_id: string; _valido_ate: string }
        Returns: undefined
      }
      banco_worker_contas: {
        Args: never
        Returns: {
          agencia: string
          ambiente: string
          banco: string
          certificado_valido_ate: string
          conexao_id: string
          conta_id: string
          numero: string
          ultima_sync_em: string
          unit_id: string
        }[]
      }
      banco_worker_credenciais: {
        Args: { _conexao_id: string }
        Returns: {
          cert_env: string
          client_id: string
          client_secret: string
        }[]
      }
      banco_worker_diagnostico: {
        Args: never
        Returns: {
          guarda_passa: boolean
          quem_conectou: string
          quem_executa: string
        }[]
      }
      banco_worker_execucao_abrir: {
        Args: { _ate: string; _conta_id: string; _de: string }
        Returns: string
      }
      banco_worker_execucao_fechar: {
        Args: {
          _erro?: string
          _execucao_id: string
          _novas: number
          _paginas: number
          _repetidas: number
          _status: string
        }
        Returns: undefined
      }
      can_access_unit: {
        Args: { _unit_id: string; _user_id: string }
        Returns: boolean
      }
      care_accept_invites_for_user: {
        Args: { p_email: string; p_user_id: string }
        Returns: number
      }
      care_actor_ativo: { Args: { _uid: string }; Returns: boolean }
      care_applicable_maintenance: {
        Args: { p_unit_id: string }
        Returns: {
          machine_id: string
          product_name: string
          rule_key: string
          seq_number: number
        }[]
      }
      care_authorize_invite: {
        Args: { _invite_id: string }
        Returns: {
          accepted_at: string | null
          accepted_user_id: string | null
          authorized_at: string | null
          authorized_by: string | null
          created_at: string
          denial_reason: string | null
          display_name: string | null
          email: string
          entrega_em: string | null
          entrega_motivo: string | null
          id: string
          invited_by: string | null
          requires_authorization: boolean
          resend_id: string | null
          role: Database["public"]["Enums"]["care_role"]
          send_error: string | null
          sent_at: string | null
          status: string
          status_entrega: string | null
          unit_ids: string[]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "care_invites"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      care_authorize_invite_only: {
        Args: { _invite_id: string }
        Returns: {
          accepted_at: string | null
          accepted_user_id: string | null
          authorized_at: string | null
          authorized_by: string | null
          created_at: string
          denial_reason: string | null
          display_name: string | null
          email: string
          entrega_em: string | null
          entrega_motivo: string | null
          id: string
          invited_by: string | null
          requires_authorization: boolean
          resend_id: string | null
          role: Database["public"]["Enums"]["care_role"]
          send_error: string | null
          sent_at: string | null
          status: string
          status_entrega: string | null
          unit_ids: string[]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "care_invites"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      care_can_access_unit: {
        Args: { _uid: string; _unit_id: string }
        Returns: boolean
      }
      care_can_create_role: {
        Args: {
          _creator: string
          _target: Database["public"]["Enums"]["care_role"]
          _unit_ids: string[]
        }
        Returns: boolean
      }
      care_can_edit_catalog: { Args: { _uid: string }; Returns: boolean }
      care_can_manage_unit: {
        Args: { _uid: string; _unit_id: string }
        Returns: boolean
      }
      care_can_see_catalog: { Args: { _uid: string }; Returns: boolean }
      care_cancel_invite: { Args: { _invite_id: string }; Returns: undefined }
      care_decide_maintenance_rule_proposal: {
        Args: { p_approve: boolean; p_note?: string; p_proposal_id: string }
        Returns: string
      }
      care_deny_invite: {
        Args: { _invite_id: string; _reason: string }
        Returns: undefined
      }
      care_email_has_account: { Args: { _email: string }; Returns: boolean }
      care_has_role: {
        Args: {
          _role: Database["public"]["Enums"]["care_role"]
          _uid: string
          _unit_id?: string
        }
        Returns: boolean
      }
      care_is_admin_or_gg: { Args: { _uid: string }; Returns: boolean }
      care_is_gestao: { Args: { _uid: string }; Returns: boolean }
      care_is_membro: { Args: { _uid: string }; Returns: boolean }
      care_machine_fully_interdicted: {
        Args: { _machine_id: string }
        Returns: boolean
      }
      care_mark_invite_sent: {
        Args: { _invite_id: string }
        Returns: undefined
      }
      care_next_machine_seq: { Args: { p_unit_id: string }; Returns: number }
      care_nunca_feitas_by_unit: {
        Args: { p_unit_id: string }
        Returns: {
          dias: number
          machine_id: string
          product_name: string
          rule_key: string
          seq_number: number
        }[]
      }
      care_overdue_preventivas_by_tecnico: {
        Args: { p_user_id: string }
        Returns: {
          days: number
          limite_days: number
          machine_id: string
          product_name: string
          rule_key: string
          seq_number: number
          unit_id: string
        }[]
      }
      care_overdue_preventivas_by_unit: {
        Args: { p_unit_id: string }
        Returns: {
          days: number
          limite_days: number
          machine_id: string
          product_name: string
          rule_key: string
          seq_number: number
        }[]
      }
      care_process_coverage_by_unit: {
        Args: { p_unit_id: string }
        Returns: {
          machines: number
          rule_key: string
          scope: string
        }[]
      }
      care_recompute_machine_status: {
        Args: { _machine_id: string }
        Returns: undefined
      }
      care_refresh_preventiva_notifs: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      care_role_needs_authorization: {
        Args: {
          _creator: string
          _target: Database["public"]["Enums"]["care_role"]
        }
        Returns: boolean
      }
      care_role_rank: { Args: { _role: string }; Returns: number }
      care_submit_maintenance_rule_change: {
        Args: {
          p_aviso: number
          p_id: string
          p_ideal: number
          p_limite: number
          p_material: string
          p_reason: string
        }
        Returns: string
      }
      care_unidades_publicas: {
        Args: never
        Returns: {
          code: string
          id: string
          name: string
        }[]
      }
      care_upcoming_preventivas_by_unit: {
        Args: { p_unit_id: string }
        Returns: {
          days: number
          dias_para_prazo: number
          ideal_days: number
          machine_id: string
          product_name: string
          rule_key: string
          seq_number: number
        }[]
      }
      care_update_maintenance_rule: {
        Args: {
          p_aviso: number
          p_id: string
          p_ideal: number
          p_limite: number
          p_material: string
          p_reason: string
        }
        Returns: {
          aviso_days: number
          checklist: Json | null
          created_at: string
          id: string
          ideal_days: number
          key: string
          limite_days: number
          material: string | null
          nome: string
        }
        SetofOptions: {
          from: "*"
          to: "care_maintenance_rules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      change_user_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"]; target: string }
        Returns: undefined
      }
      complete_my_onboarding: {
        Args: { _display_name: string; _gender: string }
        Returns: undefined
      }
      deny_user: {
        Args: { reason: string; target: string }
        Returns: undefined
      }
      eu_tenho_senha: { Args: never; Returns: boolean }
      evo_save_credential: {
        Args: {
          _branch_id?: number
          _dns: string
          _secret?: string
          _unit_id: string
        }
        Returns: undefined
      }
      evo_secret_key: { Args: { _unit_id: string }; Returns: string }
      has_finance_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved: { Args: { _user_id: string }; Returns: boolean }
      legal_actor_ativo: { Args: { _uid: string }; Returns: boolean }
      legal_admin_global: { Args: { _uid: string }; Returns: boolean }
      legal_conceder_papel: {
        Args: {
          _alvo: string
          _role: Database["public"]["Enums"]["legal_role"]
          _unit_ids: string[]
        }
        Returns: undefined
      }
      legal_conferir_campo: {
        Args: { _campo_id: string; _valor?: string }
        Returns: string
      }
      legal_conferir_faixa: { Args: { _faixa_id: string }; Returns: string }
      legal_convite_aceitar: { Args: never; Returns: string }
      legal_convite_cancelar: {
        Args: { _id: string; _motivo?: string }
        Returns: boolean
      }
      legal_correcao_devolver: {
        Args: { _motivo: string; _pedido_id: string }
        Returns: undefined
      }
      legal_correcao_marcar_aplicada: {
        Args: { _correcao_id: string; _pedido_id: string }
        Returns: undefined
      }
      legal_correcao_pedir: {
        Args: { _alvo: string; _contrato_id: string; _resumo: Json }
        Returns: string
      }
      legal_desfazer_campo: { Args: { _campo_id: string }; Returns: string }
      legal_desfazer_faixa: { Args: { _faixa_id: string }; Returns: string }
      legal_devolucao_resolver: {
        Args: { _documento_id: string }
        Returns: number
      }
      legal_direcao: { Args: { _uid: string }; Returns: boolean }
      legal_justificativa_ok: { Args: { j: Json }; Returns: boolean }
      legal_minhas_unidades: {
        Args: never
        Returns: {
          unit_id: string
          unit_name: string
        }[]
      }
      legal_pode: { Args: { _uid: string }; Returns: boolean }
      legal_pode_conferir: {
        Args: { _uid: string; _unit: string }
        Returns: boolean
      }
      legal_pode_escrever: {
        Args: { _uid: string; _unit: string }
        Returns: boolean
      }
      legal_pode_unidade: {
        Args: { _uid: string; _unit: string }
        Returns: boolean
      }
      legal_tem_papel: {
        Args: {
          _papeis: Database["public"]["Enums"]["legal_role"][]
          _uid: string
        }
        Returns: boolean
      }
      legal_unidade_do_contrato: {
        Args: { _contrato: string }
        Returns: string
      }
      legal_unidade_do_documento: {
        Args: { _documento: string }
        Returns: string
      }
      legal_worker_campo: {
        Args: {
          _campo: string
          _confianca: string
          _contrato_id: string
          _documento_id: string
          _modelo: string
          _nao_encontrado: boolean
          _observacao: string
          _pagina: number
          _trecho: string
          _valor_data: string
          _valor_num: number
          _valor_texto: string
        }
        Returns: undefined
      }
      legal_worker_concluir: {
        Args: { _documento_id: string; _erro: string; _ok: boolean }
        Returns: undefined
      }
      legal_worker_data_documento: {
        Args: {
          _data: string
          _documento_id: string
          _modelo: string
          _pagina: number
          _trecho: string
        }
        Returns: undefined
      }
      legal_worker_extrair_concluir: {
        Args: { _contrato_id: string; _erro: string; _ok: boolean }
        Returns: undefined
      }
      legal_worker_extrair_pegar: {
        Args: never
        Returns: {
          contrato_id: string
          documentos: number
          identificador: string
          paginas: number
          perfil: string
          tipo: string
        }[]
      }
      legal_worker_faixas: {
        Args: { _contrato_id: string; _faixas: Json; _modelo: string }
        Returns: number
      }
      legal_worker_faixas_aviso: {
        Args: { _contrato_id: string; _motivo: string }
        Returns: undefined
      }
      legal_worker_fila: {
        Args: never
        Returns: {
          com_erro: number
          ok: number
          pendentes: number
          rodando: number
        }[]
      }
      legal_worker_gabarito: {
        Args: { _perfil: string }
        Returns: {
          campo: string
          max_num: number
          min_num: number
          o_que_procurar: string
          obrigatorio: boolean
          ordem: number
          rotulo: string
          tipo: string
        }[]
      }
      legal_worker_pagina: {
        Args: { _documento_id: string; _pagina: number; _texto: string }
        Returns: undefined
      }
      legal_worker_paginas: {
        Args: { _documento_id: string; _paginas: number }
        Returns: undefined
      }
      legal_worker_pegar: {
        Args: never
        Returns: {
          bytes: number
          contrato_id: string
          documento_id: string
          nome_arquivo: string
          storage_path: string
          url_leitura: string
        }[]
      }
      legal_worker_perfil: {
        Args: { _perfil: string }
        Returns: {
          avisos: string
          preambulo: string
          regra_cadeia: string
          regra_data: string
          usa_faixas: boolean
        }[]
      }
      legal_worker_texto_da_cadeia: {
        Args: { _contrato_id: string }
        Returns: {
          documento_id: string
          nome_arquivo: string
          ordem: number
          pagina: number
          papel: string
          texto: string
        }[]
      }
      legal_worker_uso: {
        Args: { _contrato_id: string; _etapa: string; _uso: Json }
        Returns: undefined
      }
      registrar_amortizacao_lote: {
        Args: { _data_pagamento: string; _itens: Json; _sem_lote?: boolean }
        Returns: string
      }
      revoke_finance_access: { Args: { target: string }; Returns: undefined }
      revoke_user: { Args: { target: string }; Returns: undefined }
      set_user_units:
        | { Args: { _unit_ids: string[]; target: string }; Returns: undefined }
        | {
            Args: { _pcts?: number[]; _unit_ids: string[]; target: string }
            Returns: undefined
          }
      substituir_parcelas: {
        Args: { _financiamento_id: string; _parcelas: Json }
        Returns: number
      }
      update_my_profile: {
        Args: { _display_name: string; _gender: string }
        Returns: undefined
      }
      user_can_see_all_units: { Args: { _user_id: string }; Returns: boolean }
      wipe_finance_data: { Args: never; Returns: undefined }
      wipe_unit_finance: { Args: { p_unit_id: string }; Returns: undefined }
    }
    Enums: {
      account_status: "pending" | "approved" | "denied" | "suspended"
      app_role: "admin" | "manager" | "viewer" | "socio_investidor" | "diretor"
      care_access_request_status: "pending" | "handled" | "dismissed"
      care_load_type: "bateria" | "anilheiro" | "bateria_anilheiro" | "motor_eletronico"
      care_machine_status:
        | "ok"
        | "manutencao"
        | "parado"
        | "interdicao_solicitada"
      care_role:
        | "gerente_geral"
        | "gerente_unidade"
        | "lider"
        | "tecnico"
        | "professor"
        | "estagiario"
      care_sector: "cardio" | "musculacao" | "peso_livre"
      care_voltage: "110" | "220" | "bivolt"
      legal_role:
        | "admin"
        | "diretor"
        | "gerente_geral"
        | "gerente"
        | "advogado"
        | "socio_investidor"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_status: ["pending", "approved", "denied", "suspended"],
      app_role: ["admin", "manager", "viewer", "socio_investidor", "diretor"],
      care_access_request_status: ["pending", "handled", "dismissed"],
      care_load_type: ["bateria", "anilheiro", "bateria_anilheiro", "motor_eletronico"],
      care_machine_status: [
        "ok",
        "manutencao",
        "parado",
        "interdicao_solicitada",
      ],
      care_role: [
        "gerente_geral",
        "gerente_unidade",
        "lider",
        "tecnico",
        "professor",
        "estagiario",
      ],
      care_sector: ["cardio", "musculacao", "peso_livre"],
      care_voltage: ["110", "220", "bivolt"],
      legal_role: [
        "admin",
        "diretor",
        "gerente_geral",
        "gerente",
        "advogado",
        "socio_investidor",
      ],
    },
  },
} as const
