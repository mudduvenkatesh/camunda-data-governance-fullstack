package com.apollo.datagovernance.model;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

// ─────────────────────────────────────────────────────────────────────────────
// Customer – the root domain object whose data errors we are remediating
// ─────────────────────────────────────────────────────────────────────────────
@Entity
@Table(name = "customers")
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class Customer {

    @Id
    @Column(name = "customer_id", length = 36)
    private String customerId;

    @Column(nullable = false)
    private String fullName;

    private String email;
    private String phone;
    private String address;
    private String taxId;
    private String legalEntityType;   // INDIVIDUAL | CORPORATE | TRUST
    private String dataSourceSystem;  // CRM, MDM, ERP, etc.

    @OneToMany(mappedBy = "customer", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @Builder.Default
    private List<DataError> errors = new ArrayList<>();

    public void addError(DataError error) {
        error.setCustomer(this);
        errors.add(error);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// DataError – a single data quality error on a Customer field
// ─────────────────────────────────────────────────────────────────────────────
@Entity
@Table(name = "data_errors")
@Data @Builder @NoArgsConstructor @AllArgsConstructor
class DataErrorEntity { /* placeholder — see DataError below */ }

