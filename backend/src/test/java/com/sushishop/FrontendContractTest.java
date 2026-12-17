package com.sushishop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;

import com.sushishop.admin.dto.AdminUserResponse;
import com.sushishop.audit.dto.AuditLogResponse;
import com.sushishop.auth.dto.AuthResponse;
import com.sushishop.auth.dto.ResendVerificationResponse;
import com.sushishop.order.dto.OrderResponse;
import com.sushishop.order.dto.OrderStatusUpdateResponse;
import com.sushishop.order.dto.UserOrderResponse;
import com.sushishop.product.dto.ProductListResponse;
import com.sushishop.product.dto.ProductResponse;
import com.sushishop.product.image.dto.ProductImageResponse;
import com.sushishop.promotion.dto.PromotionResponse;
import com.sushishop.review.dto.ReviewReplyResponse;
import com.sushishop.review.dto.ReviewResponse;
import com.sushishop.review.dto.ReviewStatusResponse;
import com.sushishop.shared.address.AddressResponse;
import com.sushishop.user.dto.UserResponse;
import java.io.IOException;
import java.lang.reflect.RecordComponent;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class FrontendContractTest {

    private static final Path SOURCES = Path.of("..", "frontend", "src");
    private static final Pattern FIELD = Pattern.compile("(?m)^  (\\w+)\\??:");

    static Stream<Arguments> contracts() {
        return Stream.of(
                arguments(PromotionResponse.class, "features/promotion/types/promotion.ts"),
                arguments(AdminUserResponse.class, "features/user/types/adminUser.ts"),
                arguments(UserResponse.class, "features/user/types/user.ts"),
                arguments(ReviewResponse.class, "features/review/types/review.ts"),
                arguments(ReviewStatusResponse.class, "features/review/types/review.ts"),
                arguments(ReviewReplyResponse.class, "features/review/types/review.ts"),
                arguments(OrderStatusUpdateResponse.class, "features/order/types/order.ts"),
                arguments(UserOrderResponse.class, "features/order/types/order.ts"),
                arguments(OrderResponse.class, "features/order/types/order.ts"),
                arguments(ResendVerificationResponse.class, "features/auth/types/auth.ts"),
                arguments(AuthResponse.class, "features/auth/types/auth.ts"),
                arguments(AddressResponse.class, "types/address.ts"),
                arguments(ProductListResponse.class, "features/product/types/product.ts"),
                arguments(ProductResponse.class, "features/product/types/product.ts"),
                arguments(AuditLogResponse.class, "features/audit/types/audit.ts"),
                arguments(ProductImageResponse.class, "features/product/types/product.ts"));
    }

    @ParameterizedTest(name = "{0} matches {1}")
    @MethodSource("contracts")
    void frontendTypeHasTheFieldsTheBackendSends(Class<? extends Record> response, String file) throws IOException {
        String source = Files.readString(SOURCES.resolve(file));
        Matcher declaration = Pattern
                .compile("(?s)interface " + response.getSimpleName() + " \\{(.*?)\\n\\}")
                .matcher(source);
        assertThat(declaration.find()).as("interface %s in %s", response.getSimpleName(), file).isTrue();

        assertThat(FIELD.matcher(declaration.group(1)).results().map(result -> result.group(1)))
                .containsExactlyInAnyOrderElementsOf(Arrays.stream(response.getRecordComponents())
                        .map(RecordComponent::getName)
                        .toList());
    }
}
