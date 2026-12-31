export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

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
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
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
      asignaciones: {
        Row: {
          anterior: string | null;
          autor: string;
          fecha: string;
          id: number;
          orden_id: string;
          tecnico: string;
        };
        ComputedFields: never;
        Insert: {
          anterior?: string | null;
          autor: string;
          fecha?: string;
          id?: never;
          orden_id: string;
          tecnico: string;
        };
        Update: {
          anterior?: string | null;
          autor?: string;
          fecha?: string;
          id?: never;
          orden_id?: string;
          tecnico?: string;
        };
        Relationships: [
          {
            foreignKeyName: "asignaciones_anterior_fkey";
            columns: ["anterior"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignaciones_autor_fkey";
            columns: ["autor"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignaciones_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "ordenes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignaciones_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "responsables_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "asignaciones_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "asignaciones_tecnico_fkey";
            columns: ["tecnico"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };
      clientes: {
        Row: {
          actualizado_en: string;
          creado_en: string;
          email: string | null;
          id: string;
          nombre: string;
          telefono: string;
        };
        ComputedFields: never;
        Insert: {
          actualizado_en?: string;
          creado_en?: string;
          email?: string | null;
          id?: string;
          nombre: string;
          telefono: string;
        };
        Update: {
          actualizado_en?: string;
          creado_en?: string;
          email?: string | null;
          id?: string;
          nombre?: string;
          telefono?: string;
        };
        Relationships: [];
      };
      cobros: {
        Row: {
          cliente_id: string;
          concepto: string;
          fecha: string;
          id: string;
          importe: number;
          medio: Database["public"]["Enums"]["medio_cobro"];
          motivo: string | null;
          orden_id: string;
          responsable: string;
          revierte: string | null;
        };
        ComputedFields: never;
        Insert: {
          cliente_id: string;
          concepto: string;
          fecha?: string;
          id: string;
          importe: number;
          medio: Database["public"]["Enums"]["medio_cobro"];
          motivo?: string | null;
          orden_id: string;
          responsable: string;
          revierte?: string | null;
        };
        Update: {
          cliente_id?: string;
          concepto?: string;
          fecha?: string;
          id?: string;
          importe?: number;
          medio?: Database["public"]["Enums"]["medio_cobro"];
          motivo?: string | null;
          orden_id?: string;
          responsable?: string;
          revierte?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cobros_orden_id_cliente_id_fkey";
            columns: ["orden_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "ordenes";
            referencedColumns: ["id", "cliente_id"];
          },
          {
            foreignKeyName: "cobros_orden_id_cliente_id_fkey";
            columns: ["orden_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["orden_id", "cliente_id"];
          },
          {
            foreignKeyName: "cobros_responsable_fkey";
            columns: ["responsable"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cobros_revierte_fkey";
            columns: ["revierte"];
            isOneToOne: true;
            referencedRelation: "cobros";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cobros_revierte_fkey";
            columns: ["revierte"];
            isOneToOne: true;
            referencedRelation: "historial_cobros";
            referencedColumns: ["id"];
          },
        ];
      };
      enlaces_qr: {
        Row: {
          emitido_en: string;
          emitido_por: string;
          huella: string;
          id: string;
          orden_id: string;
          revocado_en: string | null;
          revocado_por: string | null;
        };
        ComputedFields: never;
        Insert: {
          emitido_en?: string;
          emitido_por: string;
          huella: string;
          id?: string;
          orden_id: string;
          revocado_en?: string | null;
          revocado_por?: string | null;
        };
        Update: {
          emitido_en?: string;
          emitido_por?: string;
          huella?: string;
          id?: string;
          orden_id?: string;
          revocado_en?: string | null;
          revocado_por?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "enlaces_qr_emitido_por_fkey";
            columns: ["emitido_por"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enlaces_qr_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "ordenes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enlaces_qr_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "responsables_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "enlaces_qr_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "enlaces_qr_revocado_por_fkey";
            columns: ["revocado_por"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };
      equipos: {
        Row: {
          actualizado_en: string;
          cliente_id: string;
          codigo_interno: string;
          creado_en: string;
          id: string;
          marca: string | null;
          modelo: string | null;
          numero_serie: string | null;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          actualizado_en?: string;
          cliente_id: string;
          codigo_interno?: string;
          creado_en?: string;
          id?: string;
          marca?: string | null;
          modelo?: string | null;
          numero_serie?: string | null;
          tipo: string;
        };
        Update: {
          actualizado_en?: string;
          cliente_id?: string;
          codigo_interno?: string;
          creado_en?: string;
          id?: string;
          marca?: string | null;
          modelo?: string | null;
          numero_serie?: string | null;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "equipos_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
        ];
      };
      historial_estados: {
        Row: {
          estado_anterior: Database["public"]["Enums"]["estado_orden"] | null;
          estado_nuevo: Database["public"]["Enums"]["estado_orden"];
          fecha: string;
          id: number;
          nota: string | null;
          orden_id: string;
          usuario_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          estado_anterior?: Database["public"]["Enums"]["estado_orden"] | null;
          estado_nuevo: Database["public"]["Enums"]["estado_orden"];
          fecha?: string;
          id?: never;
          nota?: string | null;
          orden_id: string;
          usuario_id?: string | null;
        };
        Update: {
          estado_anterior?: Database["public"]["Enums"]["estado_orden"] | null;
          estado_nuevo?: Database["public"]["Enums"]["estado_orden"];
          fecha?: string;
          id?: never;
          nota?: string | null;
          orden_id?: string;
          usuario_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "historial_estados_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "ordenes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "historial_estados_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "responsables_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "historial_estados_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "historial_estados_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };
      limites_qr: {
        Row: {
          cantidad: number;
          minuto: string;
          origen: string;
        };
        ComputedFields: never;
        Insert: {
          cantidad: number;
          minuto: string;
          origen: string;
        };
        Update: {
          cantidad?: number;
          minuto?: string;
          origen?: string;
        };
        Relationships: [];
      };
      orden_fotos: {
        Row: {
          creado_en: string;
          creado_por: string | null;
          id: string;
          orden_id: string;
          ruta: string;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          orden_id: string;
          ruta: string;
        };
        Update: {
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          orden_id?: string;
          ruta?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orden_fotos_creado_por_fkey";
            columns: ["creado_por"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orden_fotos_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "ordenes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orden_fotos_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "responsables_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "orden_fotos_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["orden_id"];
          },
        ];
      };
      ordenes: {
        Row: {
          accesorios: string;
          actualizado_en: string;
          cliente_id: string;
          creado_en: string;
          creado_por: string | null;
          diagnostico: string | null;
          equipo_id: string;
          estado: Database["public"]["Enums"]["estado_orden"];
          estado_fisico: string;
          falla_reportada: string;
          id: string;
          numero: number;
          pruebas: string | null;
          retirada_en: string | null;
          solicitud_huella: string | null;
          solicitud_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          accesorios?: string;
          actualizado_en?: string;
          cliente_id: string;
          creado_en?: string;
          creado_por?: string | null;
          diagnostico?: string | null;
          equipo_id: string;
          estado?: Database["public"]["Enums"]["estado_orden"];
          estado_fisico?: string;
          falla_reportada: string;
          id?: string;
          numero?: never;
          pruebas?: string | null;
          retirada_en?: string | null;
          solicitud_huella?: string | null;
          solicitud_id?: string | null;
        };
        Update: {
          accesorios?: string;
          actualizado_en?: string;
          cliente_id?: string;
          creado_en?: string;
          creado_por?: string | null;
          diagnostico?: string | null;
          equipo_id?: string;
          estado?: Database["public"]["Enums"]["estado_orden"];
          estado_fisico?: string;
          falla_reportada?: string;
          id?: string;
          numero?: never;
          pruebas?: string | null;
          retirada_en?: string | null;
          solicitud_huella?: string | null;
          solicitud_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ordenes_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ordenes_creado_por_fkey";
            columns: ["creado_por"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ordenes_equipo_id_fkey";
            columns: ["equipo_id"];
            isOneToOne: false;
            referencedRelation: "equipos";
            referencedColumns: ["id"];
          },
        ];
      };
      perfiles: {
        Row: {
          activo: boolean;
          creado_en: string;
          id: string;
          nombre: string;
          rol: Database["public"]["Enums"]["rol_usuario"];
        };
        ComputedFields: never;
        Insert: {
          activo?: boolean;
          creado_en?: string;
          id: string;
          nombre: string;
          rol: Database["public"]["Enums"]["rol_usuario"];
        };
        Update: {
          activo?: boolean;
          creado_en?: string;
          id?: string;
          nombre?: string;
          rol?: Database["public"]["Enums"]["rol_usuario"];
        };
        Relationships: [];
      };
      presupuesto_items: {
        Row: {
          cantidad: number;
          descripcion: string;
          id: string;
          precio_unitario: number;
          presupuesto_id: string;
          subtotal: number | null;
          tipo: Database["public"]["Enums"]["tipo_item_presupuesto"];
        };
        ComputedFields: never;
        Insert: {
          cantidad: number;
          descripcion: string;
          id?: string;
          precio_unitario: number;
          presupuesto_id: string;
          subtotal?: never;
          tipo: Database["public"]["Enums"]["tipo_item_presupuesto"];
        };
        Update: {
          cantidad?: number;
          descripcion?: string;
          id?: string;
          precio_unitario?: number;
          presupuesto_id?: string;
          subtotal?: never;
          tipo?: Database["public"]["Enums"]["tipo_item_presupuesto"];
        };
        Relationships: [
          {
            foreignKeyName: "presupuesto_items_presupuesto_id_fkey";
            columns: ["presupuesto_id"];
            isOneToOne: false;
            referencedRelation: "presupuestos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "presupuesto_items_presupuesto_id_fkey";
            columns: ["presupuesto_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["presupuesto_id"];
          },
        ];
      };
      presupuestos: {
        Row: {
          creado_en: string;
          creado_por: string | null;
          id: string;
          nota_respuesta: string | null;
          orden_id: string;
          respondido_en: string | null;
          respondido_por: string | null;
          respuesta: Database["public"]["Enums"]["respuesta_presupuesto"];
          total: number;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          nota_respuesta?: string | null;
          orden_id: string;
          respondido_en?: string | null;
          respondido_por?: string | null;
          respuesta?: Database["public"]["Enums"]["respuesta_presupuesto"];
          total?: number;
          version: number;
        };
        Update: {
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          nota_respuesta?: string | null;
          orden_id?: string;
          respondido_en?: string | null;
          respondido_por?: string | null;
          respuesta?: Database["public"]["Enums"]["respuesta_presupuesto"];
          total?: number;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "presupuestos_creado_por_fkey";
            columns: ["creado_por"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "presupuestos_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "ordenes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "presupuestos_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "responsables_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "presupuestos_orden_id_fkey";
            columns: ["orden_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["orden_id"];
          },
          {
            foreignKeyName: "presupuestos_respondido_por_fkey";
            columns: ["respondido_por"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };
      transiciones_estado: {
        Row: {
          desde: Database["public"]["Enums"]["estado_orden"];
          hacia: Database["public"]["Enums"]["estado_orden"];
          rol: Database["public"]["Enums"]["rol_usuario"];
        };
        ComputedFields: never;
        Insert: {
          desde: Database["public"]["Enums"]["estado_orden"];
          hacia: Database["public"]["Enums"]["estado_orden"];
          rol: Database["public"]["Enums"]["rol_usuario"];
        };
        Update: {
          desde?: Database["public"]["Enums"]["estado_orden"];
          hacia?: Database["public"]["Enums"]["estado_orden"];
          rol?: Database["public"]["Enums"]["rol_usuario"];
        };
        Relationships: [];
      };
    };
    Views: {
      historial_cobros: {
        Row: {
          cliente_id: string;
          concepto: string;
          fecha: string;
          id: string;
          importe: number;
          medio: Database["public"]["Enums"]["medio_cobro"];
          motivo: string | null;
          nombre: string;
          orden_id: string;
          responsable: string;
          revertido: boolean | null;
          revierte: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "cobros_orden_id_cliente_id_fkey";
            columns: ["orden_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "ordenes";
            referencedColumns: ["id", "cliente_id"];
          },
          {
            foreignKeyName: "cobros_orden_id_cliente_id_fkey";
            columns: ["orden_id", "cliente_id"];
            isOneToOne: false;
            referencedRelation: "saldos_ordenes";
            referencedColumns: ["orden_id", "cliente_id"];
          },
          {
            foreignKeyName: "cobros_responsable_fkey";
            columns: ["responsable"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cobros_revierte_fkey";
            columns: ["revierte"];
            isOneToOne: true;
            referencedRelation: "cobros";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cobros_revierte_fkey";
            columns: ["revierte"];
            isOneToOne: true;
            referencedRelation: "historial_cobros";
            referencedColumns: ["id"];
          },
        ];
      };
      responsables_ordenes: {
        Row: {
          abierta: boolean | null;
          horas_primera: number | null;
          nombre: string | null;
          orden_id: string;
          reasignar: boolean | null;
          tecnico: string | null;
          version: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "asignaciones_tecnico_fkey";
            columns: ["tecnico"];
            isOneToOne: false;
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saldos_ordenes: {
        Row: {
          acordado: number | null;
          cliente: string;
          cliente_id: string;
          cobrado: number | null;
          estado: Database["public"]["Enums"]["estado_orden"];
          numero: number;
          orden_id: string;
          presupuesto_id: string | null;
          saldo: number | null;
          version: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "ordenes_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      asignar_tecnico: {
        Args: { p_orden: string; p_tecnico: string; p_version: number };
        Returns: number;
      };
      buscar_clientes: {
        Args: { p_texto: string };
        Returns: {
          actualizado_en: string;
          creado_en: string;
          email: string | null;
          id: string;
          nombre: string;
          telefono: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "clientes";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      buscar_ordenes: {
        Args: {
          p_estado?: Database["public"]["Enums"]["estado_orden"];
          p_texto?: string;
        };
        Returns: {
          accesorios: string;
          actualizado_en: string;
          cliente_id: string;
          creado_en: string;
          creado_por: string | null;
          diagnostico: string | null;
          equipo_id: string;
          estado: Database["public"]["Enums"]["estado_orden"];
          estado_fisico: string;
          falla_reportada: string;
          id: string;
          numero: number;
          pruebas: string | null;
          retirada_en: string | null;
          solicitud_huella: string | null;
          solicitud_id: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "ordenes";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      buscar_ordenes_tecnico: {
        Args: {
          p_abiertas?: boolean;
          p_estado?: Database["public"]["Enums"]["estado_orden"];
          p_filtro: string;
          p_texto: string;
        };
        Returns: {
          accesorios: string;
          actualizado_en: string;
          cliente_id: string;
          creado_en: string;
          creado_por: string | null;
          diagnostico: string | null;
          equipo_id: string;
          estado: Database["public"]["Enums"]["estado_orden"];
          estado_fisico: string;
          falla_reportada: string;
          id: string;
          numero: number;
          pruebas: string | null;
          retirada_en: string | null;
          solicitud_huella: string | null;
          solicitud_id: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "ordenes";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      cambiar_estado_orden: {
        Args: {
          p_estado: Database["public"]["Enums"]["estado_orden"];
          p_nota?: string;
          p_orden_id: string;
        };
        Returns: undefined;
      };
      carga_tecnicos: {
        Args: Record<PropertyKey, never>;
        Returns: {
          cantidad: number;
          mediana_horas: number;
          nombre: string;
          reasignar: boolean;
          tecnico: string;
        }[];
      };
      cierre_diario: {
        Args: { p_dia: string };
        Returns: {
          entradas: number;
          medio: Database["public"]["Enums"]["medio_cobro"];
          neto: number;
          reversiones: number;
        }[];
      };
      consultar_qr: {
        Args: { p_huella: string; p_origen: string };
        Returns: {
          estado: string;
          fecha: string;
          numero: number;
        }[];
      };
      crear_presupuesto: {
        Args: { p_items: Json; p_orden_id: string };
        Returns: string;
      };
      detalle_panel_tecnico: {
        Args: {
          p_desde: string;
          p_filtro: string;
          p_hasta: string;
          p_plazos: Json;
        };
        Returns: {
          cliente: string;
          estado: Database["public"]["Enums"]["estado_orden"];
          fecha: string;
          grupo: string;
          horas: number;
          importe: number;
          numero: number;
          orden_id: string;
        }[];
      };
      es_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      es_personal: { Args: Record<PropertyKey, never>; Returns: boolean };
      estado_foto: {
        Args: { p_ruta: string };
        Returns: {
          existe: boolean;
          propia: boolean;
          registrada: boolean;
        }[];
      };
      filtrar_responsables: {
        Args: { p_filtro: string };
        Returns: {
          abierta: boolean | null;
          horas_primera: number | null;
          nombre: string | null;
          orden_id: string;
          reasignar: boolean | null;
          tecnico: string | null;
          version: number | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "responsables_ordenes";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      generar_codigo_interno: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      gestionar_qr: {
        Args: { p_anterior?: string; p_emitir: boolean; p_orden: string };
        Returns: {
          secreto: string;
          version: string;
        }[];
      };
      ordenes_panel: {
        Args: { p_desde: string; p_hasta: string; p_plazos?: Json };
        Returns: {
          cliente: string;
          estado: Database["public"]["Enums"]["estado_orden"];
          fecha: string;
          grupo: string;
          horas: number;
          importe: number;
          numero: number;
          orden_id: string;
        }[];
      };
      registrar_cobro: {
        Args: {
          p_concepto: string;
          p_id: string;
          p_importe?: number;
          p_medio?: Database["public"]["Enums"]["medio_cobro"];
          p_motivo?: string;
          p_orden: string;
          p_revierte?: string;
        };
        Returns: string;
      };
      registrar_ingreso: {
        Args: {
          p_accesorios?: string;
          p_cliente_id?: string;
          p_email?: string;
          p_equipo_id?: string;
          p_estado_fisico?: string;
          p_falla: string;
          p_marca?: string;
          p_modelo?: string;
          p_nombre?: string;
          p_serie?: string;
          p_solicitud_id: string;
          p_telefono?: string;
          p_tipo?: string;
        };
        Returns: string;
      };
      responder_presupuesto: {
        Args: {
          p_nota?: string;
          p_presupuesto_id: string;
          p_respuesta: Database["public"]["Enums"]["respuesta_presupuesto"];
        };
        Returns: undefined;
      };
      resumen_panel: {
        Args: { p_desde: string; p_hasta: string; p_plazos?: Json };
        Returns: {
          cantidad: number;
          grupo: string;
          importe: number;
          mayor_espera: number;
          mediana_horas: number;
        }[];
      };
      resumen_panel_tecnico: {
        Args: {
          p_desde: string;
          p_filtro: string;
          p_hasta: string;
          p_plazos: Json;
        };
        Returns: {
          cantidad: number;
          grupo: string;
          importe: number;
          mayor_espera: number;
          mediana_horas: number;
        }[];
      };
      tiene_rol: {
        Args: { roles: Database["public"]["Enums"]["rol_usuario"][] };
        Returns: boolean;
      };
    };
    Enums: {
      estado_orden:
        | "recibida"
        | "en_diagnostico"
        | "esperando_aprobacion"
        | "en_reparacion"
        | "esperando_repuesto"
        | "lista_para_retirar"
        | "entregada"
        | "devuelta_sin_reparar";
      medio_cobro:
        "efectivo" | "transferencia" | "debito" | "credito" | "mercado_pago";
      respuesta_presupuesto: "pendiente" | "aprobado" | "rechazado";
      rol_usuario: "admin" | "recepcion" | "tecnico";
      tipo_item_presupuesto: "repuesto" | "mano_de_obra";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      estado_orden: [
        "recibida",
        "en_diagnostico",
        "esperando_aprobacion",
        "en_reparacion",
        "esperando_repuesto",
        "lista_para_retirar",
        "entregada",
        "devuelta_sin_reparar",
      ],
      medio_cobro: [
        "efectivo",
        "transferencia",
        "debito",
        "credito",
        "mercado_pago",
      ],
      respuesta_presupuesto: ["pendiente", "aprobado", "rechazado"],
      rol_usuario: ["admin", "recepcion", "tecnico"],
      tipo_item_presupuesto: ["repuesto", "mano_de_obra"],
    },
  },
} as const;
